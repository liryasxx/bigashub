import { AppError } from "../middleware/errors.js";
import { recordAdminActivity } from "../utils/admin-activity.js";
export const inventoryDto = (r) => ({
  productId: r.product_id,
  productName: r.products.name,
  onHandGrams: Number(r.on_hand_grams),
  reservedGrams: Number(r.reserved_grams),
  availableGrams: Number(r.on_hand_grams - r.reserved_grams),
  updatedAt: r.updated_at,
});
export class InventoryService {
  constructor(db) {
    this.db = db;
  }
  async list({ page, limit }) {
    const [rows, total] = await Promise.all([
      this.db.inventory.findMany({
        include: { products: true },
        orderBy: { product_id: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.inventory.count(),
    ]);
    return { data: rows.map(inventoryDto), meta: { total, page, limit } };
  }
  async adjust(input, actor) {
    return this.db.$transaction(async (tx) => {
      const rows =
        await tx.$queryRaw`SELECT * FROM inventory WHERE product_id=${input.productId}::uuid FOR UPDATE`;
      if (!rows.length)
        throw new AppError(404, "NOT_FOUND", "Rice inventory not found.");
      const row = rows[0],
        next = Number(row.on_hand_grams) + input.deltaGrams;
      if (next < Number(row.reserved_grams) || next > 1000000000)
        throw new AppError(
          409,
          "STOCK_RESERVED",
          "This adjustment would conflict with stock limits or reserved rice.",
        );
      await tx.inventory.update({
        where: { product_id: input.productId },
        data: { on_hand_grams: next, updated_at: new Date() },
      });
      const movement = await tx.stock_movements.create({
        data: {
          product_id: input.productId,
          actor_id: actor,
          kind: input.deltaGrams > 0 ? "receipt" : "adjustment",
          delta_grams: input.deltaGrams,
          before_grams: row.on_hand_grams,
          after_grams: next,
          reason: input.reason,
        },
      });
      const product = await tx.products.findUnique({ where: { id: input.productId }, select: { name: true } });
await recordAdminActivity(tx, actor, { action: "inventory.adjusted", subjectId: input.productId, subjectLabel: product.name, before: { onHandGrams: Number(row.on_hand_grams) }, after: { onHandGrams: next }, reason: input.reason });
return {
id: movement.id,
        productId: movement.product_id,
        deltaGrams: Number(movement.delta_grams),
        beforeGrams: Number(movement.before_grams),
        afterGrams: Number(movement.after_grams),
        reason: movement.reason,
        createdAt: movement.created_at,
      };
    });
  }
}
