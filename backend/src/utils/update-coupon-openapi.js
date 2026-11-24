import { readFileSync, writeFileSync } from "node:fs";
import YAML from "yaml";

const file = new URL("../../openapi.yaml", import.meta.url);
const doc = YAML.parseDocument(readFileSync(file, "utf8"));

const ref = (name) => ({
  $ref: "#/components/schemas/" + name,
});

const parameter = (name) => ({
  $ref: "#/components/parameters/" + name,
});

const errors = Object.fromEntries([
  ["400", "BadRequest"],
  ["401", "Unauthorized"],
  ["403", "Forbidden"],
  ["404", "NotFound"],
  ["409", "Conflict"],
  ["413", "PayloadTooLarge"],
  ["422", "UnprocessableEntity"],
  ["429", "TooManyRequests"],
  ["500", "ServerError"],
].map(([code, name]) => [
  code,
  { $ref: "#/components/responses/" + name },
]));

const properties = {
  code: {
    type: "string",
    minLength: 3,
    maxLength: 40,
    pattern: "^[A-Za-z0-9][A-Za-z0-9_-]+$",
  },

  type: {
    type: "string",
    enum: ["percentage", "fixed"],
  },

  value: {
    type: "integer",
    minimum: 1,
    maximum: 100000000,
    description:
      "Percentage uses basis points (5%=500, maximum 10000); fixed uses PHP centavos.",
  },

  minSpendCentavos: {
    type: "integer",
    minimum: 0,
    maximum: 100000000,
  },

  startsAt: { type: "string", format: "date-time" },
  expiresAt: { type: "string", format: "date-time" },

  totalLimit: {
    type: "integer",
    minimum: 1,
    maximum: 1000000,
  },

  perCustomerLimit: {
    type: "integer",
    minimum: 1,
    maximum: 1000000,
  },

  active: { type: "boolean" },
};

const input = {
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,

  description:
    "Expiry must follow the start. Per-customer limit cannot exceed total limit. New or enabled coupons require a future expiry. Amounts exclude delivery and apply after bulk savings.",

  oneOf: [
    {
      properties: {
        type: { enum: ["percentage"] },
        value: { maximum: 10000 },
      },
    },
    {
      properties: {
        type: { enum: ["fixed"] },
      },
    },
  ],
};

const update = structuredClone(input);

update.required.push("expectedRevision");

update.properties.expectedRevision = {
  type: "string",
  pattern: "^[a-f0-9]{64}$",
};

const output = {
  type: "object",
  additionalProperties: false,

  properties: {
    ...properties,

    id: { type: "string", format: "uuid" },

    revision: {
      type: "string",
      pattern: "^[a-f0-9]{64}$",
    },

    status: {
      type: "string",
      enum: [
        "active",
        "inactive",
        "scheduled",
        "expired",
        "exhausted",
      ],
    },

    committedUses: { type: "integer", minimum: 0 },
    reservedUses: { type: "integer", minimum: 0 },
    remainingUses: { type: "integer", minimum: 0 },
  },
};

output.required = Object.keys(output.properties);

for (const [name, schema] of Object.entries({
  AdminCouponInput: input,
  AdminCouponUpdate: update,
  AdminCoupon: output,
})) {
  doc.setIn(["components", "schemas", name], schema);
}

const response = (data, paged = false) => ({
  description: "Successful administrator response. Not cached.",

  content: {
    "application/json": {
      schema: {
        type: "object",
        additionalProperties: false,

        required: [
          "success",
          "data",
          ...(paged ? ["meta"] : []),
        ],

        properties: {
          success: { type: "boolean", enum: [true] },
          data,
          ...(paged ? { meta: ref("Meta") } : {}),
        },
      },
    },
  },
});

const body = (name) => ({
  required: true,
  content: {
    "application/json": {
      schema: ref(name),
    },
  },
});

const base = {
  tags: ["Admin Operations"],

  description:
    "Requires an admin session and current database admin role. Codes normalize to uppercase. Reservations count until committed or released.",
};

doc.setIn(["paths", "/api/v1/admin/coupons"], {
  get: {
    ...base,
    operationId: "listAdminCoupons",
    summary: "Search coupon settings and usage",

    parameters: [
      parameter("Page"),
      parameter("Limit"),
      {
        in: "query",
        name: "search",
        schema: { type: "string", maxLength: 40 },
      },
      {
        in: "query",
        name: "active",
        schema: {
          type: "string",
          enum: ["true", "false"],
        },
      },
    ],

    responses: {
      "200": response({
        type: "array",
        items: ref("AdminCoupon"),
      }, true),
      ...errors,
    },
  },

  post: {
    ...base,
    operationId: "createAdminCoupon",
    summary: "Create a percentage or fixed-peso coupon",
    parameters: [parameter("CsrfToken")],
    requestBody: body("AdminCouponInput"),

    responses: {
      "201": response(ref("AdminCoupon")),
      ...errors,
    },
  },
});

doc.setIn(["paths", "/api/v1/admin/coupons/{id}"], {
  get: {
    ...base,
    operationId: "getAdminCoupon",
    summary: "Read coupon configuration and usage",
    parameters: [parameter("Id")],

    responses: {
      "200": response(ref("AdminCoupon")),
      ...errors,
    },
  },

  put: {
    ...base,
    operationId: "updateAdminCoupon",
    summary: "Edit a coupon with configuration and quota protection",

    description:
      base.description +
      " Code is immutable. All fields and expectedRevision are required. COUPON_CHANGED rejects a stale editor; COUPON_LIMIT_USED rejects limits below committed/reserved uses. Coupon edits share checkout's coupon lock. Existing order totals and saved discounts are retained. Disable with active=false; deletion is not offered.",

    parameters: [
      parameter("Id"),
      parameter("CsrfToken"),
    ],

    requestBody: body("AdminCouponUpdate"),

    responses: {
      "200": response(ref("AdminCoupon")),
      ...errors,
    },
  },
});

doc.setIn(["info", "version"], "0.9.0");

writeFileSync(file, doc.toString({ lineWidth: 160 }));

const spec = doc.toJS();
let refs = 0;

function check(value) {
  if (!value || typeof value !== "object") return;

  if (value.$ref) {
    let target = spec;

    for (const part of value.$ref.slice(2).split("/")) {
      target = target?.[part];
    }

    if (!target) {
      throw new Error("Unresolved " + value.$ref);
    }

    refs++;
  }

  for (const item of Object.values(value)) check(item);
}

check(spec);

console.log(
  "Coupon API documentation updated. References:",
  refs,
);