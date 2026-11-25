import { AppError } from "../middleware/errors.js";
import { OrderPolicyFactory } from "../patterns/order-lifecycle.js";

function receiptFor(order) {
  if (
    !["paid", "processing", "shipped", "delivered"].includes(
      order.status,
    )
  ) {
    return null;
  }

  const payment = (order.payment_attempts || [])
    .filter(
      (p) =>
        p.provider === "maya" &&
        p.state === "succeeded" &&
        p.verified_at &&
        p.expected_amount_centavos === order.total_centavos &&
        p.verified_amount_centavos === order.total_centavos &&
        p.expected_currency === order.currency &&
        p.verified_currency === order.currency &&
        p.payment_reference &&
        p.checkout_reference === p.payment_reference,
    )
    .sort(
      (a, b) =>
        +new Date(a.verified_at) - +new Date(b.verified_at) ||
        a.id.localeCompare(b.id),
    )[0];

  return payment
    ? {
        provider: "Maya",
        environment: "sandbox",
        paymentReference: payment.payment_reference,
        paidAt: payment.verified_at,
        amountCentavos: payment.verified_amount_centavos,
        currency: payment.verified_currency,
      }
    : null;
}

export const orderDto = (
  o,
  detail = false,
  paymentEnabled = false,
) => ({
  id: o.id,
  orderNumber: o.order_number,
  status: o.status,
  currency: o.currency,

  totals: {
    subtotalCentavos: o.subtotal_centavos,
    bulkDiscountCentavos: o.bulk_discount_centavos,
    couponDiscountCentavos: o.coupon_discount_centavos,
    shippingCentavos: o.shipping_centavos,
    totalCentavos: o.total_centavos,
    totalWeightGrams: o.total_weight_grams,
    currency: o.currency,
  },

  couponCode: o.coupon_code_snapshot,
  expiresAt: o.expires_at,
  createdAt: o.created_at,
  updatedAt: o.updated_at,

  ...(detail
    ? {
        shipping: {
          name: o.shipping_name,
          phone: o.shipping_phone,
          address: o.shipping_address,
          city: o.shipping_city,
          postalCode: o.shipping_postal_code,
        },

        items: o.order_items.map((i) => ({
          id: i.id,
          productId: i.product_id,
          packOptionId: i.pack_option_id,
          productName: i.product_name_snapshot,
          formatLabel: i.format_label_snapshot,
          packWeightGrams: i.pack_weight_grams,
          quantity: i.quantity,
          basePriceCentavosPerKg:
            i.base_price_centavos_per_kg,
          baseAmountCentavos: i.base_amount_centavos,
          bulkDiscountBps: i.bulk_discount_bps,
          bulkDiscountCentavos: i.bulk_discount_centavos,
          lineTotalCentavos: i.line_total_centavos,
        })),

        history: o.order_status_history.map((h) => ({
          id: h.id,
          previousStatus: h.previous_status,
          nextStatus: h.next_status,
          actorType: h.actor_type,
          reason: h.reason,
          createdAt: h.created_at,
        })),

        canCancel: OrderPolicyFactory.forOrder(o).canCancel(o),
        paymentAvailable: paymentEnabled,
        receipt: receiptFor(o),
      }
    : {}),
});

export class OrderService {
  constructor(repo, reservations, paymentEnabled = false) {
    Object.assign(this, {
      repo,
      reservations,
      paymentEnabled,
    });
  }

  async list(userId, query) {
    await this.reservations.expireDue();

    const result = await this.repo.list(userId, query);

    return {
      data: result.rows.map((o) => orderDto(o)),
      meta: result.meta,
    };
  }

  async detail(userId, id) {
    const initial = await this.repo.owned(id, userId);

    if (!initial) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }

    await this.reservations.expireOne(id);

    return orderDto(
      await this.repo.owned(id, userId),
      true,
      this.paymentEnabled,
    );
  }

  async cancel(userId, id, reason) {
    if (!(await this.repo.owned(id, userId))) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }

    await this.reservations.expireOne(id);

    return this.repo.transaction(async (tx) => {
      const order = await this.repo.lockOwned(id, userId, tx);

      if (!order) {
        throw new AppError(404, "NOT_FOUND", "Order not found.");
      }

      if (order.status === "cancelled") {
        return orderDto(order, true, this.paymentEnabled);
      }

      if (!OrderPolicyFactory.forOrder(order).canCancel(order)) {
        throw new AppError(
          409,
          "ORDER_NOT_CANCELLABLE",
          "This order can no longer be cancelled here.",
        );
      }

      await this.repo.release(
        order,
        "cancelled",
        userId,
        reason,
        tx,
      );

      return orderDto(
        await this.repo.owned(id, userId, tx),
        true,
        this.paymentEnabled,
      );
    });
  }
}