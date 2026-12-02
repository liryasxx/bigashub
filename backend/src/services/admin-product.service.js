import { randomUUID } from "node:crypto";
import { AppError } from "../middleware/errors.js";
import { productDto } from "./catalog.service.js";
import { recordAdminActivity, productActivity } from "../utils/admin-activity.js";

const WEIGHTS = [1000, 5000, 25000, 50000];

const fields = (input) => ({
  category_id: input.categoryId,
  sku: input.sku,
  name: input.name,
  description: input.description,
  image_url: input.imageUrl || null,
  base_price_centavos_per_kg: input.basePriceCentavosPerKg,
  active: input.active,
});

export class AdminProductService {
  async remove(actorId, id, expectedVersion) {
    const message =
      "This product has stock, cart items or order/inventory history. " +
      "Edit it and turn off Active in the storefront instead.";

    try {
      await this.repo.transaction(async (tx) => {
        await this.authorize(actorId, tx);

        const current = await this.repo.lock(id, tx);

        if (!current) {
          throw new AppError(
            404,
            "NOT_FOUND",
            "Rice product not found.",
          );
        }

        if (current.version !== expectedVersion) {
          throw new AppError(
            409,
            "PRODUCT_CHANGED",
            "This product changed. Refresh products before deleting it.",
          );
        }

        if (
          !current.inventory ||
          current.inventory.on_hand_grams !== 0n ||
          current.inventory.reserved_grams !== 0n ||
          await this.repo.hasHistory(id, tx)
        ) {
          throw new AppError(
            409,
            "PRODUCT_IN_USE",
            message,
          );
        }

        await this.repo.remove(id, tx);

        await recordAdminActivity(tx, actorId, {
          action: "product.deleted",
          subjectId: id,
          subjectLabel: current.name,
          before: productActivity(current),
          reason: "Unused rice product deleted.",
        });
      });
    } catch (error) {
      if (error.code === "P2003") {
        throw new AppError(
          409,
          "PRODUCT_IN_USE",
          message,
        );
      }

      throw error;
    }
  }
  constructor(repo) {
    this.repo = repo;
  }

  async authorize(actorId, tx) {
    if ((await this.repo.admin(actorId, tx))?.role !== "admin") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Administrator access is required.",
      );
    }
  }

  async categories(actorId) {
    await this.authorize(actorId);

    const data = await this.repo.categories();

    return {
      data,
      meta: {
        total: data.length,
        page: 1,
        limit: Math.max(1, data.length),
      },
    };
  }

  async list(actorId, query) {
    await this.authorize(actorId);

    const result = await this.repo.list(query);

    return {
      data: result.rows.map(productDto),
      meta: result.meta,
    };
  }

  async detail(actorId, id) {
    await this.authorize(actorId);

    const row = await this.repo.get(id);

    if (!row) {
      throw new AppError(
        404,
        "NOT_FOUND",
        "Rice product not found.",
      );
    }

    return productDto(row);
  }

  async save(actorId, input, id) {
    try {
      return await this.repo.transaction(async (tx) => {
        await this.authorize(actorId, tx);
let before = null;
if (id) {
          const current = await this.repo.lock(id, tx);

          if (!current) {
            throw new AppError(
              404,
              "NOT_FOUND",
              "Rice product not found.",
            );
          }

          if (current.version !== input.expectedVersion) {
            throw new AppError(
              409,
              "PRODUCT_CHANGED",
              "Another update changed this product. Close the editor, refresh products and open it again.",
            );
          }
        before = productActivity(current);
}
const category = await this.repo.category(input.categoryId, tx);

        if (!category?.active) {
          throw new AppError(
            422,
            "CATEGORY_UNAVAILABLE",
            "Choose an active rice category.",
          );
        }

        if (!id) {
          const suffix = randomUUID().replaceAll("-", "");

          const slug =
            input.name
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "")
              .slice(0, 80) || "rice";

          const created = await this.repo.create({
              ...fields(input),
              slug: `${slug}-${suffix}`,

              inventory: {
                create: {
                  on_hand_grams: 0,
                  reserved_grams: 0,
                },
              },

              pack_options: {
                create: WEIGHTS.map((weight) => ({
                  weight_grams: weight,
                  label: `${weight / 1000} kg${weight >= 25000 ? " sack" : ""}`,
                  active: input.packWeights.includes(weight),
                })),
              },

              price_tiers: {
                create: [
                  {
                    min_weight_grams: 25000,
                    discount_bps: 200,
                  },
                  {
                    min_weight_grams: 50000,
                    discount_bps: 400,
                  },
                ],
              }}, tx);
await recordAdminActivity(tx, actorId, { action: "product.created", subjectId: created.id, subjectLabel: created.name, after: productActivity(created) });
return productDto(created);
        }

        await this.repo.update(id, {
          ...fields(input),
          version: { increment: 1 },
          updated_at: new Date(),
        }, tx);

        for (const weight of WEIGHTS) {
          await this.repo.pack(
            id,
            weight,
            input.packWeights.includes(weight),
            tx,
          );
        }

        const updated = await this.repo.get(id, tx);
await recordAdminActivity(tx, actorId, { action: "product.updated", subjectId: id, subjectLabel: updated.name, before, after: productActivity(updated) });
return productDto(updated);
      });
    } catch (error) {
      if (error.code === "P2002") {
        throw new AppError(
          409,
          "SKU_EXISTS",
          "That SKU already exists. Choose a different SKU.",
        );
      }

      throw error;
    }
  }
}