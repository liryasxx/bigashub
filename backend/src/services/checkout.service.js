import { createHash, randomUUID } from "node:crypto";
import { AppError } from "../middleware/errors.js";
import { quoteFingerprint } from "../utils/checkout-token.js";
import { orderDto } from "./order.service.js";
import { notifyOrder } from "../utils/order-notifications.js";

export class CheckoutService {
  constructor(repo, pricing, reservations, tokens) {
    this.repo = repo;
    this.pricing = pricing;
    this.reservations = reservations;
    this.tokens = tokens;
  }

  async preview(userId, couponCode) {
    await this.reservations.expireDue();

    return this.repo.transaction(async (tx) => {
      const cart = await this.repo.lockCart(userId, tx);

      if (!cart.cart_items.length) {
        throw new AppError(
          422,
          "CART_EMPTY",
          "Add rice to your basket before checkout.",
        );
      }

      const quote = await this.pricing.quote(
        {
          items: cart.cart_items.map((item) => ({
            packOptionId: item.pack_option_id,
            quantity: item.quantity,
          })),
          ...(couponCode ? { couponCode } : {}),
        },
        userId,
        tx,
      );

      return {
        cartVersion: cart.version,
        quote,
        idempotencyKey: randomUUID(),
        quoteToken: this.tokens.issue(
          userId,
          cart.version,
          couponCode,
          quote,
        ),
      };
    });
  }

  async place(userId, input, key) {
    const hash = createHash("sha256")
      .update(JSON.stringify(input))
      .digest("hex");

    await this.reservations.expireDue();

    return this.repo.transaction(async (tx) => {
      const cart = await this.repo.lockCart(userId, tx);
      const previous = await this.repo.idempotency(userId, key, tx);

      if (previous) {
        if (previous.request_sha256 !== hash) {
          throw new AppError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "This request key was already used for another checkout.",
          );
        }

        const existing = await this.repo.owned(
          previous.order_id,
          userId,
          tx,
        );

        return {
          order: orderDto(existing, true),
          replayed: true,
        };
      }

      const claims = this.tokens.verify(input.quoteToken, userId);

      this.tokens.assertFresh(claims);

      if (
        claims.cartVersion !== cart.version ||
        !cart.cart_items.length
      ) {
        throw new AppError(
          409,
          "CART_CHANGED",
          "Your basket changed. Review the updated order summary.",
        );
      }

      await this.repo.lockInventory(
        cart.cart_items.map((item) => item.product_id),
        tx,
      );

      const coupon = await this.repo.lockCoupon(
        claims.couponCode,
        tx,
      );

      const quote = await this.pricing.quote(
        {
          items: cart.cart_items.map((item) => ({
            packOptionId: item.pack_option_id,
            quantity: item.quantity,
          })),
          ...(claims.couponCode
            ? { couponCode: claims.couponCode }
            : {}),
        },
        userId,
        tx,
      );

      this.tokens.assertFresh(claims);

      if (quoteFingerprint(quote) !== claims.fingerprint) {
        throw new AppError(
          409,
          "QUOTE_CHANGED",
          "Prices or discounts changed. Review your order summary again.",
        );
      }

      const id = randomUUID();
      const expiresAt = new Date(Date.now() + 15 * 60000);
      const totals = quote.totals;

      const date = new Date()
        .toISOString()
        .slice(0, 10)
        .replaceAll("-", "");

      const reference = id
        .replaceAll("-", "")
        .slice(0, 16)
        .toUpperCase();

      await this.repo.create(
        {
          id,
          order_number: `BG-${date}-${reference}`,
          user_id: userId,
          status: "pending_payment",
          currency: "PHP",

          shipping_name: input.shipping.name,
          shipping_phone: input.shipping.phone,
          shipping_address: input.shipping.address,
          shipping_city: input.shipping.city,
          shipping_postal_code: input.shipping.postalCode,

          subtotal_centavos: totals.subtotalCentavos,
          bulk_discount_centavos: totals.bulkDiscountCentavos,
          coupon_discount_centavos: totals.couponDiscountCentavos,
          shipping_centavos: totals.shippingCentavos,
          total_centavos: totals.totalCentavos,
          total_weight_grams: totals.totalWeightGrams,

          coupon_code_snapshot: claims.couponCode,
          cart_version: cart.version,
          expires_at: expiresAt,

          order_items: {
            create: quote.items.map((item) => ({
              product_id: item.productId,
              pack_option_id: item.packOptionId,

              product_name_snapshot: item.productName,
              format_label_snapshot: item.formatLabel,

              pack_weight_grams: item.packWeightGrams,
              quantity: item.quantity,

              base_price_centavos_per_kg:
                item.basePriceCentavosPerKg,

              base_amount_centavos: item.baseAmountCentavos,
              bulk_discount_bps: item.bulkDiscountBps,
              bulk_discount_centavos: item.bulkDiscountCentavos,
              line_total_centavos: item.lineTotalCentavos,
            })),
          },
        },
        tx,
      );

      const weights = new Map();

      for (const item of quote.items) {
        const currentWeight = weights.get(item.productId) || 0;
        const addedWeight = item.packWeightGrams * item.quantity;

        weights.set(item.productId, currentWeight + addedWeight);
      }

      await this.repo.reserve(id, weights, expiresAt, tx);

      if (coupon) {
        await this.repo.reserveCoupon(
          coupon.id,
          id,
          userId,
          expiresAt,
          tx,
        );
      }

      await this.repo.history(
        id,
        null,
        "pending_payment",
        userId,
        "Order placed; awaiting payment.",
        tx,
      );

      await this.repo.remember(userId, key, hash, id, tx);
      await this.repo.clearCart(cart, tx);
      await notifyOrder(tx, id, "new_order");

      const order = await this.repo.owned(id, userId, tx);

      return {
        order: orderDto(order, true),
        replayed: false,
      };
    });
  }
}