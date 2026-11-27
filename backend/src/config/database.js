import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
let shared;
export const getDatabase = (options) => (shared ??= createDatabase(options));

export async function createDatabase({
  url = process.env.DATABASE_URL,
  memory = false,
  port = 54329,
  migrate = false,
  client = true,
} = {}) {
  let embedded, socket;
  if (!url) {
    if (process.env.NODE_ENV === "production")
      throw new Error("Production requires DATABASE_URL.");
    await mkdir(path.join(projectRoot, ".data"), { recursive: true });
    embedded = new PGlite(
      memory ? undefined : path.join(projectRoot, ".data/postgres"),
    );
    await embedded.waitReady;
    socket = new PGLiteSocketServer({
      db: embedded,
      host: "127.0.0.1",
      port,
      maxConnections: 10,
    });
    await socket.start();
    url = `postgresql://postgres:postgres@127.0.0.1:${port}/bigasan?sslmode=disable`;
  }
  const pool = new pg.Pool({
    connectionString: url,
    max: embedded ? 1 : 10,
    connectionTimeoutMillis: 30000,
    idleTimeoutMillis: 30000,
  });
  pool.on("error", () => console.error("Database connection error."));
  try {
    const result = await pool.query(
      "SELECT to_regclass('public.users') AS name",
    );
    if (!result.rows[0].name) {
      if (!migrate)
        throw new Error(
          "Database schema is missing. Initialize a dedicated development database first.",
        );
      await pool.query(
        await readFile(
          path.join(
            projectRoot,
            "backend/prisma/migrations/001_initial/migration.sql",
          ),
          "utf8",
        ),
      );
    }
    if (embedded && migrate) {
      await pool.query(
        await readFile(
          path.join(
            projectRoot,
            "backend/src/models/notifications.sql",
          ),
          "utf8",
        ),
      );
    }

    if (embedded && migrate) { await pool.query(await readFile(path.join(projectRoot, "backend/src/models/admin-activity.sql"), "utf8")); }
let prisma;
    if (client) {
      const { PrismaClient } = await import("@prisma/client");
      prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    }
    return {
      pool,
      prisma,
      embedded: !!embedded,
      close: async () => {
        if (prisma) await prisma.$disconnect();
        if (!pool.ended) await pool.end();
        if (socket) await socket.stop();
        if (embedded) await embedded.close();
      },
    };
  } catch (error) {
    await pool.end();
    if (socket) await socket.stop();
    if (embedded) await embedded.close();
    throw error;
  }
}
