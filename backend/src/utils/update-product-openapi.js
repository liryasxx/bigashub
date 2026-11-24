import { readFileSync, writeFileSync } from "node:fs";
import YAML from "yaml";

const file = new URL("../../openapi.yaml", import.meta.url);
const doc = YAML.parseDocument(readFileSync(file, "utf8"));

const response = (name) => ({
  $ref: "#/components/responses/" + name,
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
].map(([code, name]) => [code, response(name)]));

const properties = {
  categoryId: { type: "string", format: "uuid" },

  sku: {
    type: "string",
    minLength: 2,
    maxLength: 40,
    pattern: "^[A-Za-z0-9][A-Za-z0-9_-]+$",
  },

  name: { type: "string", minLength: 2, maxLength: 120 },

  description: {
    type: "string",
    minLength: 3,
    maxLength: 3000,
  },

  imageUrl: {
    type: "string",
    maxLength: 500,
    description:
      "Empty for the category photo, or a local /images/rice/ path ending in jpg, jpeg, png or webp. Only letters, digits, underscores, hyphens and directory slashes are accepted.",
  },

  basePriceCentavosPerKg: {
    type: "integer",
    minimum: 1,
    maximum: 1000000,
  },

  active: { type: "boolean" },

  packWeights: {
    type: "array",
    minItems: 1,
    maxItems: 4,
    uniqueItems: true,
    items: {
      type: "integer",
      enum: [1000, 5000, 25000, 50000],
    },
  },
};

const create = {
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
};

const update = {
  ...structuredClone(create),
  required: [...create.required, "expectedVersion"],
  properties: {
    ...properties,
    expectedVersion: {
      type: "integer",
      minimum: 1,
      maximum: 2147483646,
    },
  },
};

const body = (schema) => ({
  required: true,
  content: {
    "application/json": { schema },
  },
});

const base = {
  tags: ["Admin Operations"],
  description:
    "Requires a signed-in administrator and a current database admin role. Responses use Cache-Control: no-store.",
};

const paths = {
  "/api/v1/admin/products": {
    get: {
      ...base,
      operationId: "listAdminProducts",
      summary: "Search active and inactive rice products",

      parameters: [
        parameter("Page"),
        parameter("Limit"),
        {
          in: "query",
          name: "search",
          schema: { type: "string", maxLength: 120 },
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
        "200": response("Products"),
        ...errors,
      },
    },

    post: {
      ...base,
      operationId: "createAdminProduct",
      summary: "Create rice with zero stock and standard bulk tiers",

      description:
        base.description +
        " Creates product, four persistent pack rows, zero inventory and 2%/25 kg plus 4%/50 kg bulk tiers in one transaction. Only selected packs are active. Add stock using the existing stock-adjustment endpoint. SKU is normalized to uppercase; a duplicate returns SKU_EXISTS.",

      parameters: [parameter("CsrfToken")],
      requestBody: body(create),

      responses: {
        "201": response("Product"),
        ...errors,
      },
    },
  },

  "/api/v1/admin/products/{id}": {
    get: {
      ...base,
      operationId: "getAdminProduct",
      summary: "Read a rice product including inactive pack options",
      parameters: [parameter("Id")],

      responses: {
        "200": response("Product"),
        ...errors,
      },
    },

    put: {
      ...base,
      operationId: "updateAdminProduct",
      summary: "Replace editable rice details with version protection",

      description:
        base.description +
        " Requires expectedVersion and every editable field. Stale edits return PRODUCT_CHANGED. Product and pack IDs remain stable; inactive packs are retained for carts and order history. Product edits acquire the same inventory lock used by checkout. Existing order snapshots, reservations, stock balances and bulk tiers remain unchanged. Changing active to false hides the product from online shopping.",

      parameters: [
        parameter("Id"),
        parameter("CsrfToken"),
      ],

      requestBody: body(update),

      responses: {
        "200": response("Product"),
        ...errors,
      },
    },
  },

  "/api/v1/admin/products/categories": {
    get: {
      ...base,
      operationId: "listAdminProductCategories",
      summary: "List active rice categories for product editing",

      responses: {
        "200": response("Categories"),
        ...errors,
      },
    },
  },
};

for (const [key, value] of Object.entries(paths)) {
  doc.setIn(["paths", key], value);
}

doc.setIn(["info", "version"], "0.8.0");

const description = doc.getIn(["info", "description"]);

if (!description.includes("Admin product management")) {
  doc.setIn(
    ["info", "description"],
    description +
      " Admin product management supports creation, full edits, active flags, stable pack IDs and optimistic product versions. Public catalog responses revalidate online.",
  );
}

writeFileSync(file, doc.toString({ lineWidth: 160 }));

const spec = doc.toJS();
let refs = 0;

function walk(value) {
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

  for (const part of Object.values(value)) walk(part);
}

walk(spec);

console.log("Product API documentation updated.");
console.log("Resolved references:", refs);