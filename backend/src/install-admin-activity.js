import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";

const required = [
  "backend/src/models/admin-activity.sql",
  "backend/src/utils/admin-activity.js",
  "backend/src/repositories/admin-activity.repository.js",
  "backend/src/services/admin-activity.service.js",
  "backend/src/controllers/admin-activity.controller.js",
  "backend/src/routes/admin-activity.routes.js",
  "frontend/src/components/AdminActivityPanel.jsx",
  "frontend/src/admin-activity.css",
];

for (const file of ["package.json", ...required]) {
  if (!fs.existsSync(file)) {
    throw new Error(
      `Missing ${file}. Run this from your bigasan folder after creating the new files.`,
    );
  }
}

function pattern(text) {
  const tokens = text.match(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|[^\s]/g,
  );

  const parts = [];

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];

    if (
      token === "," &&
      [")", "]", "}"].includes(tokens[index + 1])
    ) {
      continue;
    }

    const escaped = token.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&",
    );

    parts.push(
      [")", "]", "}"].includes(token)
        ? "(?:,\\s*)?" + escaped
        : escaped,
    );
  }

  return new RegExp(parts.join("\\s*"), "g");
}

const changes = [];

const plans = [
  {
    file: "backend/src/services/admin-product.service.js",
    markers: [
      'action: "product.created"',
      'action: "product.updated"',
    ],
    steps: [
      [
        'import { productDto } from "./catalog.service.js";',
        'import { productDto } from "./catalog.service.js";\nimport { recordAdminActivity, productActivity } from "../utils/admin-activity.js";',
      ],
      [
        "await this.authorize(actorId, tx);\nif (id) {",
        "await this.authorize(actorId, tx);\nlet before = null;\nif (id) {",
      ],
      [
        "}\nconst category = await this.repo.category(input.categoryId, tx);",
        "before = productActivity(current);\n}\nconst category = await this.repo.category(input.categoryId, tx);",
      ],
      [
        "return productDto(await this.repo.create({",
        "const created = await this.repo.create({",
      ],
      [
        "}, tx));",
        '}, tx);\nawait recordAdminActivity(tx, actorId, { action: "product.created", subjectId: created.id, subjectLabel: created.name, after: productActivity(created) });\nreturn productDto(created);',
      ],
      [
        "return productDto(await this.repo.get(id, tx));",
        'const updated = await this.repo.get(id, tx);\nawait recordAdminActivity(tx, actorId, { action: "product.updated", subjectId: id, subjectLabel: updated.name, before, after: productActivity(updated) });\nreturn productDto(updated);',
      ],
    ],
  },
  {
    file: "backend/src/services/admin-coupon.service.js",
    markers: [
      'action: id ? "coupon.updated" : "coupon.created"',
    ],
    steps: [
      [
        'import { AppError } from "../middleware/errors.js";',
        'import { AppError } from "../middleware/errors.js";\nimport { recordAdminActivity, couponActivity } from "../utils/admin-activity.js";',
      ],
      [
        "await this.authorize(actorId, tx);\nif (id) {",
        "await this.authorize(actorId, tx);\nlet before = null;\nif (id) {",
      ],
      [
        "}\nif ((!id || input.active)",
        "before = couponActivity(current);\n}\nif ((!id || input.active)",
      ],
      [
        "return dto(row, (await this.repo.usage([row.id], tx)).get(row.id));",
        'await recordAdminActivity(tx, actorId, { action: id ? "coupon.updated" : "coupon.created", subjectId: row.id, subjectLabel: row.code, before, after: couponActivity(row) });\nreturn dto(row, (await this.repo.usage([row.id], tx)).get(row.id));',
      ],
    ],
  },
  {
    file: "backend/src/services/inventory.service.js",
    markers: ['action: "inventory.adjusted"'],
    steps: [
      [
        'import { AppError } from "../middleware/errors.js";',
        'import { AppError } from "../middleware/errors.js";\nimport { recordAdminActivity } from "../utils/admin-activity.js";',
      ],
      [
        "return {\nid: movement.id,",
        'const product = await tx.products.findUnique({ where: { id: input.productId }, select: { name: true } });\nawait recordAdminActivity(tx, actor, { action: "inventory.adjusted", subjectId: input.productId, subjectLabel: product.name, before: { onHandGrams: Number(row.on_hand_grams) }, after: { onHandGrams: next }, reason: input.reason });\nreturn {\nid: movement.id,',
      ],
    ],
  },
  {
    file: "backend/src/repositories/admin-order.repository.js",
    markers: ['action: "order.status_changed"'],
    steps: [
      [
        'import { notifyOrder } from "../utils/order-notifications.js";',
        'import { notifyOrder } from "../utils/order-notifications.js";\nimport { recordAdminActivity } from "../utils/admin-activity.js";',
      ],
      [
        "await notifyOrder(tx, order.id, nextStatus);",
        'await notifyOrder(tx, order.id, nextStatus);\nawait recordAdminActivity(tx, actorId, { action: "order.status_changed", subjectId: order.id, subjectLabel: order.order_number, before: { status: order.status }, after: { status: nextStatus }, reason });',
      ],
    ],
  },
  {
    file: "backend/src/controllers/controllers.js",
    markers: ["await activity.signIn(user.id)"],
    steps: [
      [
        "export function controllers({ auth, catalog, catalogRepo, cart, inventory }) {",
        "export function controllers({ auth, catalog, catalogRepo, cart, inventory, activity = null }) {",
      ],
      [
        "login: async (req, res) => {\nconst user = await auth.login(req.validated.body);\nawait rotate(req);\nreq.session.user = user;\nawait save(req);\nok(res, { user });\n},",
        'login: async (req, res) => {\nconst user = await auth.login(req.validated.body);\nawait rotate(req);\nreq.session.user = user;\nawait save(req);\ntry { if (user.role === "admin" && activity) await activity.signIn(user.id); }\ncatch (error) { await new Promise((resolve) => req.session.destroy(() => resolve())); res.clearCookie("bigashub.sid", { path: "/" }); throw error; }\nok(res, { user });\n},',
      ],
    ],
  },
  {
    file: "backend/src/app.js",
    markers: [
      "const activity = new AdminActivityService",
      "adminActivityRoutes(adminActivityControllers(activity))",
    ],
    steps: [
      [
        'import express from "express";',
        'import express from "express";\nimport { AdminActivityRepository } from "./repositories/admin-activity.repository.js";\nimport { AdminActivityService } from "./services/admin-activity.service.js";\nimport { adminActivityControllers } from "./controllers/admin-activity.controller.js";\nimport { adminActivityRoutes } from "./routes/admin-activity.routes.js";',
      ],
      [
        "const c = controllers({ auth, catalog, catalogRepo, cart, inventory });",
        "const activity = new AdminActivityService(new AdminActivityRepository(db.prisma));\nconst c = controllers({ auth, catalog, catalogRepo, cart, inventory, activity });",
      ],
      [
        'app.use("/api", () => {',
        'app.use("/api/v1/admin/activity", adminActivityRoutes(adminActivityControllers(activity)));\napp.use("/api", () => {',
      ],
    ],
  },
  {
    file: "backend/src/config/database.js",
    markers: ['"backend/src/models/admin-activity.sql"'],
    steps: [
      [
        "let prisma;",
        'if (embedded && migrate) { await pool.query(await readFile(path.join(projectRoot, "backend/src/models/admin-activity.sql"), "utf8")); }\nlet prisma;',
      ],
    ],
  },
  {
    file: "frontend/src/components/AdminWorkspace.jsx",
    markers: ['key: "activity"'],
    steps: [
      [
        "ChartNoAxesCombined, ClipboardList, Package, Scale, Ticket, Webhook",
        "ChartNoAxesCombined, ClipboardList, History, Package, Scale, Ticket, Webhook",
      ],
      [
        '{ key: "webhooks", label: "Webhook events", icon: Webhook, child: 5 },',
        '{ key: "webhooks", label: "Webhook events", icon: Webhook, child: 5 },\n{ key: "activity", label: "Activity log", icon: History, child: 6 },',
      ],
    ],
  },
  {
    file: "frontend/src/pages/AdminPage.jsx",
    markers: ["<AdminActivityPanel />"],
    steps: [
      [
        'import { AdminWebhookPanel } from "../components/AdminWebhookPanel";',
        'import { AdminWebhookPanel } from "../components/AdminWebhookPanel";\nimport { AdminActivityPanel } from "../components/AdminActivityPanel";',
      ],
      [
        "<AdminWebhookPanel />",
        "<AdminWebhookPanel />\n<AdminActivityPanel />",
      ],
    ],
  },
];

for (const plan of plans) {
  const original = fs.readFileSync(plan.file, "utf8");

  const done = plan.markers.map((marker) =>
    pattern(marker).test(original),
  );

  if (done.every(Boolean)) continue;

  if (done.some(Boolean)) {
    throw new Error(
      `Partial activity update in ${plan.file}. Restore that file before retrying.`,
    );
  }

  let updated = original;

  for (const [before, after] of plan.steps) {
    const regex = pattern(before);

    if ([...updated.matchAll(regex)].length !== 1) {
      throw new Error(
        `Could not safely update ${plan.file}. Nothing has been changed. Share its current code for an exact replacement.`,
      );
    }

    updated = updated.replace(regex, () => after);
  }

  changes.push({
    file: plan.file,
    original,
    updated,
  });
}

const file = "backend/openapi.yaml";
const original = fs.readFileSync(file, "utf8");
const spec = JSON.parse(JSON.stringify(YAML.parse(original)));

spec.info.version = "0.17.0";

spec.paths["/api/v1/admin/activity"] = {
  get: {
    tags: ["Admin Operations"],
    operationId: "listAdminActivity",
    summary: "Read the private admin activity log",
    description:
      "Read-only. The current database role must be admin. Date filters use inclusive Asia/Manila calendar dates. Search matches admin names or item labels literally. Entries describe successful application actions after logging was installed.",
    parameters: [
      {
        in: "query",
        name: "page",
        schema: {
          type: "integer",
          minimum: 1,
          maximum: 1000000,
          default: 1,
        },
      },
      {
        in: "query",
        name: "limit",
        schema: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          default: 10,
        },
      },
      {
        in: "query",
        name: "category",
        schema: {
          type: "string",
          enum: [
            "products",
            "coupons",
            "inventory",
            "orders",
            "account",
          ],
        },
      },
      {
        in: "query",
        name: "search",
        schema: {
          type: "string",
          minLength: 1,
          maxLength: 80,
        },
      },
      {
        in: "query",
        name: "from",
        schema: { type: "string", format: "date" },
      },
      {
        in: "query",
        name: "to",
        schema: { type: "string", format: "date" },
      },
    ],
    responses: {
      "200": {
        description:
          "Matching entries, newest first. Private responses are not cached.",
        content: {
          "application/json": {
            schema: {
              $ref: "#/components/schemas/AdminActivityResult",
            },
          },
        },
      },
      ...Object.fromEntries(
        [
          ["401", "Unauthorized"],
          ["403", "Forbidden"],
          ["422", "UnprocessableEntity"],
          ["429", "TooManyRequests"],
          ["500", "ServerError"],
        ].map(([status, name]) => [
          status,
          { $ref: `#/components/responses/${name}` },
        ]),
      ),
    },
  },
};

spec.components.schemas.AdminActivityEntry = {
  type: "object",
  additionalProperties: false,
  required: [
    "id",
    "actorId",
    "actorName",
    "category",
    "action",
    "subjectId",
    "subjectLabel",
    "before",
    "after",
    "reason",
    "createdAt",
  ],
  properties: {
    id: { type: "string", format: "uuid" },
    actorId: {
      type: "string",
      format: "uuid",
      nullable: true,
    },
    actorName: { type: "string", maxLength: 100 },
    category: {
      type: "string",
      enum: [
        "products",
        "coupons",
        "inventory",
        "orders",
        "account",
      ],
    },
    action: {
      type: "string",
      enum: [
        "product.created",
        "product.updated",
        "coupon.created",
        "coupon.updated",
        "inventory.adjusted",
        "order.status_changed",
        "auth.login",
      ],
    },
    subjectId: { type: "string", format: "uuid" },
    subjectLabel: { type: "string", maxLength: 200 },
    before: {
      type: "object",
      nullable: true,
      additionalProperties: true,
    },
    after: {
      type: "object",
      nullable: true,
      additionalProperties: true,
    },
    reason: {
      type: "string",
      nullable: true,
      maxLength: 500,
    },
    createdAt: {
      type: "string",
      format: "date-time",
    },
  },
};

spec.components.schemas.AdminActivityResult = {
  type: "object",
  additionalProperties: false,
  required: ["success", "data", "meta"],
  properties: {
    success: { type: "boolean", enum: [true] },
    data: {
      type: "array",
      maxItems: 50,
      items: {
        $ref: "#/components/schemas/AdminActivityEntry",
      },
    },
    meta: {
      $ref: "#/components/schemas/Meta",
    },
  },
};

const updated = YAML.stringify(spec, {
  lineWidth: 120,
});

YAML.parse(updated);

changes.push({
  file,
  original,
  updated,
});

const backup = path.join(
  ".data",
  "activity-backup",
  new Date().toISOString().replace(/[:.]/g, "-"),
);

for (const item of changes) {
  const target = path.join(backup, item.file);

  fs.mkdirSync(path.dirname(target), {
    recursive: true,
  });

  fs.writeFileSync(target, item.original);
}

for (const item of changes) {
  fs.writeFileSync(item.file, item.updated);
}

console.log("Activity hooks, tab and API docs updated.");
console.log("Backup:", backup);