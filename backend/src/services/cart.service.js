import { AppError } from "../middleware/errors.js";
export class CartService {
  constructor(repo, pricing, db) {
    this.repo = repo;
    this.pricing = pricing;
    this.db = db;
  }
  async read(userId) {
    const cart = await this.repo.get(userId),
      warnings = [];
    let quote = null;
    const items = cart.cart_items.map((l) => ({
      id: l.id,
      productId: l.product_id,
      packOptionId: l.pack_option_id,
      productName: l.products.name,
categoryName: l.products.categories.name,
imageUrl: l.products.image_url,
      formatLabel: l.pack_options.label,
      packWeightGrams: l.pack_options.weight_grams,
      quantity: l.quantity,
      available: l.products.active && l.pack_options.active,
    }));
    if (items.length) {
      try {
        quote = await this.pricing.quote(
          {
            items: items.map((i) => ({
              packOptionId: i.packOptionId,
              quantity: i.quantity,
            })),
          },
          userId,
        );
      } catch (e) {
        if (!e.status) throw e;
        warnings.push({ code: e.code, message: e.message });
      }
    }
    return { id: cart.id, version: cart.version, items, quote, warnings };
  }
  async change(userId, input, itemId, remove = false) {
    await this.repo.get(userId);
    await this.db.$transaction(async (tx) => {
      const rows =
        await tx.$queryRaw`SELECT id FROM carts WHERE user_id = ${userId}::uuid FOR UPDATE`;
      const cartId = rows[0].id;
      const cart = await tx.carts.findUnique({
        where: { id: cartId },
        include: { cart_items: true },
      });
      if (remove) {
        const row = cart.cart_items.find((l) => l.id === itemId);
        if (!row) throw new AppError(404, "NOT_FOUND", "Cart item not found.");
        await tx.cart_items.delete({ where: { id: itemId } });
      } else {
        const row = itemId
          ? cart.cart_items.find((l) => l.id === itemId)
          : cart.cart_items.find(
              (l) => l.pack_option_id === input.packOptionId,
            );
        if (itemId && !row)
          throw new AppError(404, "NOT_FOUND", "Cart item not found.");
        const target = row?.pack_option_id || input.packOptionId,
          count = itemId
            ? input.quantity
            : (row?.quantity || 0) + input.quantity;
        const candidate = cart.cart_items
          .filter((l) => l.pack_option_id !== target)
          .map((l) => ({
            packOptionId: l.pack_option_id,
            quantity: l.quantity,
          }));
        candidate.push({ packOptionId: target, quantity: count });
        if (candidate.length > 40)
          throw new AppError(
            422,
            "CART_LIMIT",
            "Your cart can contain at most 40 formats.",
          );
        await this.pricing.quote({ items: candidate }, userId, tx);
        await tx.cart_items.upsert({
          where: {
            cart_id_pack_option_id: { cart_id: cartId, pack_option_id: target },
          },
          create: {
            cart_id: cartId,
            pack_option_id: target,
            product_id: (
              await tx.pack_options.findUnique({ where: { id: target } })
            ).product_id,
            quantity: count,
          },
          update: { quantity: count },
        });
      }
      await tx.carts.update({
        where: { id: cartId },
        data: { version: { increment: 1 }, updated_at: new Date() },
      });
    });
    return remove ? undefined : this.read(userId);
  }
}
