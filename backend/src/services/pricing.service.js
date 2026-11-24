import { AppError } from "../middleware/errors.js";
import { BulkPricingRule, RetailPricingRule } from "../patterns/pricing.js";
export class PricingService {
  constructor(repo, db) {
    this.repo = repo;
    this.db = db;
    this.rules = [new BulkPricingRule(), new RetailPricingRule()];
  }
  async quote(input, userId, client = this.db) {
    const combined = new Map();
    for (const l of input.items)
      combined.set(
        l.packOptionId,
        (combined.get(l.packOptionId) || 0) + l.quantity,
      );
    if ([...combined.values()].some((n) => n > 1000))
      throw new AppError(
        422,
        "INVALID_QUANTITY",
        "A format can have at most 1,000 packs.",
      );
    const packs = await this.repo.packs([...combined.keys()], client);
    if (packs.length !== combined.size)
      throw new AppError(
        422,
        "INVALID_FORMAT",
        "One of the selected rice formats is unavailable.",
      );
    const grouped = new Map();
    for (const p of packs) {
      const product = p.products,
        count = combined.get(p.id);
      if (!p.active || !product.active || !product.categories.active)
        throw new AppError(
          409,
          "PRODUCT_UNAVAILABLE",
          "A selected rice product is unavailable.",
        );
      const grams = p.weight_grams * count;
      const group = grouped.get(product.id) || {
        product,
        grams: 0,
        base: 0,
        lines: [],
      };
      const base = (product.base_price_centavos_per_kg * grams) / 1000;
      group.grams += grams;
      group.base += base;
      group.lines.push({
        productId: product.id,
        packOptionId: p.id,
        productName: product.name,
        formatLabel: p.label,
        packWeightGrams: p.weight_grams,
        quantity: count,
        basePriceCentavosPerKg: product.base_price_centavos_per_kg,
        baseAmountCentavos: base,
      });
      grouped.set(product.id, group);
    }
    const items = [];
    let subtotal = 0,
      bulk = 0,
      weight = 0;
    for (const g of grouped.values()) {
      const available =
        Number(g.product.inventory?.on_hand_grams ?? 0) -
        Number(g.product.inventory?.reserved_grams ?? 0);
      if (g.grams > available)
        throw new AppError(
          409,
          "OUT_OF_STOCK",
          `There is not enough ${g.product.name} available.`,
        );
      const ctx = { ...g, tiers: g.product.price_tiers };
      const r = this.rules.find((r) => r.matches(ctx)).calculate(ctx);
      g.lines.sort((a, b) => a.packOptionId.localeCompare(b.packOptionId));
      const allocated = g.lines.map((l) =>
        Number((BigInt(r.discount) * BigInt(l.baseAmountCentavos)) / BigInt(g.base)),
      );
      let remainder = r.discount - allocated.reduce((a, b) => a + b, 0);
      for (let i = 0; remainder > 0; i++, remainder--)
        allocated[i % allocated.length]++;
      g.lines.forEach((l, i) =>
        items.push({
          ...l,
          bulkDiscountBps: r.bps,
          bulkDiscountCentavos: allocated[i],
          lineTotalCentavos: l.baseAmountCentavos - allocated[i],
        }),
      );
      subtotal += g.base;
      bulk += r.discount;
      weight += g.grams;
    }
    if (weight > 1000000 || subtotal > 100000000)
      throw new AppError(
        422,
        "ORDER_TOO_LARGE",
        "Please keep an order within 1,000 kg and ₱1,000,000.",
      );
    let discount = 0;
    if (input.couponCode) {
      if (!userId)
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Sign in to apply a coupon.",
        );
      const c = await client.coupons.findUnique({
          where: { code: input.couponCode.toUpperCase() },
        }),
        now = new Date();
      if (!c || !c.active)
        throw new AppError(
          422,
          "COUPON_INVALID",
          "This coupon is unavailable.",
        );
      if (c.expires_at <= now)
        throw new AppError(422, "COUPON_EXPIRED", "This coupon has expired.");
      if (c.starts_at > now || subtotal - bulk < c.min_spend_centavos)
        throw new AppError(
          422,
          "COUPON_MIN_SPEND",
          "This order does not meet the coupon requirements.",
        );
            const usage = {
        coupon_id: c.id,
        state: { in: ["reserved", "committed"] },
      };
      const [total, own] = await Promise.all([
        client.coupon_redemptions.count({ where: usage }),
        client.coupon_redemptions.count({
          where: { ...usage, user_id: userId },
        }),
      ]);
      if (total >= c.total_limit || own >= c.per_customer_limit)
        throw new AppError(
          422,
          "COUPON_EXHAUSTED",
          "This coupon has reached its usage limit.",
        );
      discount = Math.min(
        subtotal - bulk,
        c.type === "fixed"
          ? c.value
          : Math.floor(((subtotal - bulk) * c.value) / 10000),
      );
    }
    const shipping = items.length ? 5000 : 0;
    return {
      items,
      totals: {
        subtotalCentavos: subtotal,
        bulkDiscountCentavos: bulk,
        couponDiscountCentavos: discount,
        shippingCentavos: shipping,
        totalCentavos: subtotal - bulk - discount + shipping,
        totalWeightGrams: weight,
        currency: "PHP",
      },
      expiresAt: new Date(Date.now() + 5 * 60000).toISOString(),
      stockReserved: false,
    };
  }
}
