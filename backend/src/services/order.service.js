import { AppError } from "../middleware/errors.js";
import { OrderPolicyFactory } from "../patterns/order-lifecycle.js";

export const orderDto = (order, detail = false) => ({
  id: order.id,
  orderNumber: order.order_number,
  status: order.status,
  currency: order.currency,

  totals: {
    subtotalCentavos: order.subtotal_centavos,
    bulkDiscountCentavos: order.bulk_discount_centavos,
    couponDiscountCentavos: order.coupon_discount_centavos,
    shippingCentavos: order.shipping_centavos,
    totalCentavos: order.total_centavos,
    totalWeightGrams: order.total_weight_grams,
    currency: order.currency,
  },

  couponCode: order.coupon_code_snapshot,
  expiresAt: order.expires_at,
  createdAt: order.created_at,
  updatedAt: order.updated_at,

  ...(detail
    ? {
        shipping: {
          name: order.shipping_name,
          phone: order.shipping_phone,
          address: order.shipping_address,
          city: order.shipping_city,
          postalCode: order.shipping_postal_code,
        },

        items: order.order_items.map((item) => ({
          id: item.id,
          productId: item.product_id,
          packOptionId: item.pack_option_id,
          productName: item.product_name_snapshot,
          formatLabel: item.format_label_snapshot,
          packWeightGrams: item.pack_weight_grams,
          quantity: item.quantity,
          basePriceCentavosPerKg: item.base_price_centavos_per_kg,
          baseAmountCentavos: item.base_amount_centavos,
          bulkDiscountBps: item.bulk_discount_bps,
          bulkDiscountCentavos: item.bulk_discount_centavos,
          lineTotalCentavos: item.line_total_centavos,
        })),

        history: order.order_status_history.map((entry) => ({
          id: entry.id,
          previousStatus: entry.previous_status,
          nextStatus: entry.next_status,
          actorType: entry.actor_type,
          reason: entry.reason,
          createdAt: entry.created_at,
        })),

        canCancel: OrderPolicyFactory.forOrder(order).canCancel(order),
        paymentAvailable: false,
      }
    : {}),
});

export class OrderService {
  constructor(repo, reservations) {
    this.repo = repo;
    this.reservations = reservations;
  }

  async list(userId, query) {
    await this.reservations.expireDue();

    const result = await this.repo.list(userId, query);

    return {
      data: result.rows.map((order) => orderDto(order)),
      meta: result.meta,
    };
  }

  async detail(userId, id) {
    const initial = await this.repo.owned(id, userId);

    if (!initial) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }

    await this.reservations.expireOne(id);

    const order = await this.repo.owned(id, userId);

    return orderDto(order, true);
  }

  async cancel(userId, id, reason) {
    const initial = await this.repo.owned(id, userId);

    if (!initial) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }

    await this.reservations.expireOne(id);

    return this.repo.transaction(async (tx) => {
      const order = await this.repo.lockOwned(id, userId, tx);

      if (!order) {
        throw new AppError(404, "NOT_FOUND", "Order not found.");
      }

      if (order.status === "cancelled") {
        return orderDto(order, true);
      }

      const policy = OrderPolicyFactory.forOrder(order);

      if (!policy.canCancel(order)) {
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

      const updatedOrder = await this.repo.owned(id, userId, tx);

      return orderDto(updatedOrder, true);
    });
  }
}