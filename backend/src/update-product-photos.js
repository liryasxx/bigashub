import { access, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { getDatabase } from "./config/database.js";

const folder = new URL(
  "../../frontend/public/images/rice/products/",
  import.meta.url,
);

export async function applyProductPhotos(prisma) {
  const catalog = JSON.parse(
    await readFile(new URL("catalog.json", folder), "utf8"),
  );

  if (
    catalog.length !== 20 ||
    new Set(catalog.map((p) => p.sku)).size !== 20
  ) {
    throw new Error("The product catalog must contain 20 unique SKUs.");
  }

  for (const p of catalog) {
    if (!/^rice-\d{3}\.(jpg|jpeg|png|webp)$/.test(p.file)) {
      throw new Error(`Invalid image filename for ${p.sku}.`);
    }

    await access(new URL(p.file, folder));
  }

  return prisma.$transaction(
    async (tx) => {
      const rows = await tx.products.findMany({
        where: {
          sku: { in: catalog.map((p) => p.sku) },
        },
        include: { categories: true },
      });

      const bySku = new Map(rows.map((p) => [p.sku, p]));

      for (const p of catalog) {
        if (bySku.get(p.sku)?.categories.name !== p.category) {
          throw new Error(
            `Missing product or unexpected category: ${p.sku}.`,
          );
        }
      }

      let updated = 0;

      for (const p of catalog) {
        const row = bySku.get(p.sku);

        const metadata = {
          name: p.name,
          slug: p.name
            .toLowerCase()
            .replace(/['’]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
          image_url: `/images/rice/products/${p.file}`,
          description:
            `Reference product: ${p.name}. Supplier packaging is pictured. ` +
            "This classroom catalog uses sample prices and Bigasan demo repack sizes, " +
            "which may differ from the package shown.",
        };

        const unchanged = Object.entries(metadata).every(
          ([key, value]) => row[key] === value,
        );

        if (unchanged) continue;

        await tx.products.update({
          where: { id: row.id },
          data: {
            ...metadata,
            version: { increment: 1 },
            updated_at: new Date(),
          },
        });

        updated++;
      }

      return {
        products: catalog.length,
        updated,
      };
    },
    {
      maxWait: 10000,
      timeout: 60000,
    },
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await import("./config/env.js");

  const db = await getDatabase();

  try {
    console.log("Product photos:", await applyProductPhotos(db.prisma));
  } finally {
    await db.close();
  }
}