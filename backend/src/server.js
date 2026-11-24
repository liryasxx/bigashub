import "./config/env.js";

import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import express from "express";
import compression from "compression";

import { getDatabase, projectRoot } from "./config/database.js";
import { createApp } from "./app.js";
import { seed } from "./seed.js";
import { startReservationWorker } from "./utils/reservation-worker.js";

import { MayaCheckoutAdapter } from "./patterns/maya-checkout.adapter.js";
import { GeminiRiceAdapter } from "./patterns/gemini-rice.adapter.js";

const production = process.argv.includes("--production");
const preview = process.argv.includes("--preview");
const apiOnly = process.argv.includes("--api-only");

if (preview && production) {
  throw new Error(
    "Use --preview by itself for local build testing.",
  );
}

if (production) {
  process.env.NODE_ENV = "production";
}

const port = Number(process.env.PORT || 3001);
const origin =
  process.env.PUBLIC_ORIGIN || `http://localhost:${port}`;

if (
  production &&
  (
    !process.env.DATABASE_URL ||
    !process.env.SESSION_SECRET ||
    !origin.startsWith("https://")
  )
) {
  throw new Error(
    "Production requires DATABASE_URL, SESSION_SECRET and an HTTPS PUBLIC_ORIGIN.",
  );
}

let secret = process.env.SESSION_SECRET;

if (!secret) {
  const secretPath = path.join(
    projectRoot,
    ".data/session-secret",
  );

  await mkdir(path.dirname(secretPath), {
    recursive: true,
  });

  try {
    secret = await readFile(secretPath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;

    secret = randomBytes(48).toString("hex");

    await writeFile(secretPath, secret, {
      mode: 0o600,
    });
  }
}

const db = await getDatabase({
  migrate: !production && !process.env.DATABASE_URL,
  port: Number(process.env.DEV_DB_PORT || 54329),
});

if (!production && !(await db.prisma.products.count())) {
  await seed(db.prisma);
}

const mayaProvider =
  process.env.MAYA_PUBLIC_KEY && process.env.MAYA_SECRET_KEY
    ? new MayaCheckoutAdapter({
        publicKey: process.env.MAYA_PUBLIC_KEY,
        secretKey: process.env.MAYA_SECRET_KEY,
      })
    : null;

const geminiKey = process.env.GEMINI_API_KEY?.trim();

const geminiModel =
  process.env.GEMINI_MODEL?.trim() ||
  "gemini-3.5-flash-lite";

const aiProvider = geminiKey
  ? new GeminiRiceAdapter({
      key: geminiKey,
      model: geminiModel,
    })
  : null;

const app = createApp(db, {
  secret,
  origin,
  production,
  mayaProvider,
  aiProvider,
});

const server = createServer(app);

console.log("GEMINI_KEY_PRESENT:", Boolean(geminiKey));
console.log("GEMINI_MODEL:", geminiModel);
console.log(
  "AI_PROVIDER_CONNECTED:",
  Boolean(app.locals.riceAssistant?.provider),
);

let vite;

const stopReservationWorker = startReservationWorker({
  async expireDue() {
    await app.locals.webhooks.processDue();
    await app.locals.payments.reconcileDue();
    return app.locals.reservations.expireDue();
  },
});

if (
  preview &&
  ![
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
  ].includes(origin)
) {
  throw new Error(
    `Local preview requires PUBLIC_ORIGIN=http://localhost:${port}`,
  );
}

if (apiOnly) {
  app.get("/", (req, res) => res.redirect("/api-docs/"));
} else if (!production && !preview) {
  const { createServer: createVite } = await import("vite");

  vite = await createVite({
    root: path.join(projectRoot, "frontend"),
    configFile: path.join(
      projectRoot,
      "frontend/vite.config.js",
    ),
    server: {
      middlewareMode: true,
      hmr: { server },
    },
    appType: "spa",
  });

  app.use(vite.middlewares);
} else {
  app.use(compression());

  app.use(
    express.static(path.join(projectRoot, "frontend/dist"), {
      index: false,

      setHeaders(res, filePath) {
        const versionedAsset = filePath.includes(
          `${path.sep}assets${path.sep}`,
        );

        res.setHeader(
          "Cache-Control",
          versionedAsset
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        );
      },
    }),
  );

  app.use((req, res) => {
    res.set("Cache-Control", "no-cache");

    res.sendFile(
      path.join(projectRoot, "frontend/dist/index.html"),
    );
  });
}

server.listen(port, preview ? "127.0.0.1" : "0.0.0.0", () => {
  console.log(
    `\nBigasHub is ready at http://localhost:${port}` +
    `\nAPI documentation: http://localhost:${port}/api-docs\n`,
  );
});

async function close() {
  server.close();
  await vite?.close();
  await stopReservationWorker();
  await db.close();
  process.exit(0);
}

process.once("SIGINT", close);
process.once("SIGTERM", close);