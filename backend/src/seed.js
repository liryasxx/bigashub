import "./config/env.js";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { getDatabase } from "./config/database.js";
export const seedId = (value) => {
  const h = createHash("sha256")
    .update("bigasan:" + value)
    .digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
export const demoPassword = "BigasanDemo!2026";
export async function seed(db) {
  if (process.env.NODE_ENV === "production")
    throw new Error(
      "Development seed accounts cannot be created in production.",
    );
  const categories = [
    [
      "White Rice",
      [
        "Dinorado Select",
        "Jasmine Everyday",
        "Sinandomeng Classic",
        "Long Grain Family",
      ],
    ],
    [
      "Brown Rice",
      [
        "Brown Rice Everyday",
        "Whole Grain Brown",
        "Brown Rice Select",
        "Brown Rice Family",
      ],
    ],
    [
      "Red Rice",
      [
        "Red Rice Everyday",
        "Red Rice Select",
        "Red Rice Family",
        "Red Rice Premium",
      ],
    ],
    [
      "Black Rice",
      [
        "Black Rice Everyday",
        "Black Rice Select",
        "Black Rice Family",
        "Black Rice Premium",
      ],
    ],
    [
      "Glutinous Rice",
      [
        "Malagkit Classic",
        "Malagkit Select",
        "Sticky Rice Family",
        "Malagkit Premium",
      ],
    ],
  ];
  const hash = await bcrypt.hash(demoPassword, 12);
  for (const [email, name, role] of [
    ["admin@bigasan.test", "Store Administrator", "admin"],
    ["cy@bigasan.test", "Cy", "customer"],
    ["customer@bigasan.test", "Customer", "customer"],
  ])
    await db.users.upsert({
      where: { email },
      update: {},
      create: {
        id: seedId(email),
        email,
        display_name: name,
        role,
        password_hash: hash,
      },
    });
  let index = 0;
  for (const [category, names] of categories) {
    const categoryId = seedId(category),
      slug = category.toLowerCase().replaceAll(" ", "-");
    await db.categories.upsert({
      where: { slug },
      update: {},
      create: { id: categoryId, slug, name: category },
    });
    for (const name of names) {
      const id = seedId(name),
        productSlug = name.toLowerCase().replaceAll(" ", "-"),
        price =
          [5800, 7200, 7600, 9200, 6800][Math.floor(index / 4)] +
          (index % 4) * 300;
      await db.products.upsert({
        where: { sku: `RICE-${String(++index).padStart(3, "0")}` },
        update: {},
        create: {
          id,
          category_id: categoryId,
          sku: `RICE-${String(index).padStart(3, "0")}`,
          slug: productSlug,
          name,
          description: `${category} for your everyday table. Choose a small pack for the week or a larger sack for the family. This product, its price and stock are illustrative project data.`,
          base_price_centavos_per_kg: price,
        },
      });
      await db.inventory.upsert({
        where: { product_id: id },
        update: {},
        create: { product_id: id, on_hand_grams: 300000, reserved_grams: 0 },
      });
      for (const weight of [1000, 5000, 25000, 50000])
        await db.pack_options.upsert({
          where: {
            product_id_weight_grams: { product_id: id, weight_grams: weight },
          },
          update: {},
          create: {
            id: seedId(`${name}-${weight}`),
            product_id: id,
            weight_grams: weight,
            label: `${weight / 1000} kg${weight >= 25000 ? " sack" : ""}`,
          },
        });
      for (const [grams, bps] of [
        [25000, 200],
        [50000, 400],
      ])
        await db.price_tiers.upsert({
          where: {
            product_id_min_weight_grams: {
              product_id: id,
              min_weight_grams: grams,
            },
          },
          update: {},
          create: {
            product_id: id,
            min_weight_grams: grams,
            discount_bps: bps,
          },
        });
    }
  }
  for (const [code, type, value, min] of [
    ["WELCOME5", "percentage", 500, 50000],
    ["BIGAS100", "fixed", 10000, 100000],
    ["FAMILY3", "percentage", 300, 10000],
  ])
    await db.coupons.upsert({
      where: { code },
      update: {},
      create: {
        code,
        type,
        value,
        min_spend_centavos: min,
        starts_at: new Date(Date.now() - 86400000),
        expires_at: new Date(Date.now() + 365 * 86400000),
        total_limit: 100,
        per_customer_limit: 2,
      },
    });
  return { products: 20, categories: 5 };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const db = await getDatabase({ migrate: !process.env.DATABASE_URL });
  try {
    console.log("Seeded development catalog:", await seed(db.prisma));
  } finally {
    await db.close();
  }
}

