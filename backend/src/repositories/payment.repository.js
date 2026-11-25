import { OrderRepository } from "./order.repository.js";
import { notifyOrder } from "../utils/order-notifications.js";

export class PaymentRepository extends OrderRepository {
  latest(orderId, tx = this.db) {
    return tx.payment_attempts.findFirst({
      where: { order_id: orderId },
      orderBy: [{ created_at: "desc" }, { id: "desc" }],
    });
  }

  attempt(id, tx = this.db) {
    return tx.payment_attempts.findUnique({ where: { id } });
  }

  order(id) {
    return this.db.orders.findUnique({ where: { id } });
  }

  touch(id) {
    return this.db.payment_attempts.updateMany({
      where: {
        id,
        state: { in: ["creating", "pending", "uncertain"] },
      },
      data: {
        updated_at: new Date(),
        error_code: "MAYA_CHECK_RETRY",
      },
    });
  }

  async lockOrder(id, tx) {
    const rows = await tx.$queryRaw`
      SELECT id FROM orders WHERE id=${id}::uuid FOR UPDATE
    `;

    return rows.length
      ? tx.orders.findUnique({ where: { id }, include: this.include })
      : null;
  }

  paymentKey(userId, key, tx) {
    return tx.idempotency_requests.findUnique({
      where: {
        user_id_scope_key: {
          user_id: userId,
          scope: "payment_retry",
          key,
        },
      },
    });
  }

  rememberPayment(userId, key, hash, orderId, attemptId, tx) {
    return tx.idempotency_requests.create({
      data: {
        user_id: userId,
        scope: "payment_retry",
        key,
        request_sha256: hash,
        order_id: orderId,
        payment_attempt_id: attemptId,
      },
    });
  }

  holds(orderId, tx) {
    return tx.inventory_reservations.findMany({
      where: { order_id: orderId, state: "active" },
      orderBy: { product_id: "asc" },
    });
  }

  createAttempt(data, tx) {
    return tx.payment_attempts.create({ data });
  }

  updateAttempt(id, data, tx = this.db) {
    return tx.payment_attempts.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async extend(orderId, expiresAt, tx) {
    await tx.orders.update({
      where: { id: orderId },
      data: { expires_at: expiresAt, updated_at: new Date() },
    });

    await tx.inventory_reservations.updateMany({
      where: { order_id: orderId, state: "active" },
      data: { expires_at: expiresAt },
    });

    await tx.coupon_redemptions.updateMany({
      where: { order_id: orderId, state: "reserved" },
      data: { expires_at: expiresAt },
    });
  }

  async mark(order, status, attemptId, reason, tx) {
    if (order.status === status) return;

    await tx.orders.update({
      where: { id: order.id },
      data: { status, updated_at: new Date() },
    });

    await tx.order_status_history.create({
      data: {
        order_id: order.id,
        previous_status: order.status,
        next_status: status,
        actor_type: "system",
        reason,
        payment_attempt_id: attemptId,
      },
    });

    if (status === "paid") {
      await notifyOrder(
        tx,
        order.id,
        "payment_confirmed",
      );
    }

    if (status === "payment_review") {
      await notifyOrder(
        tx,
        order.id,
        "payment_review",
      );
    }
  }

  stock(productId, tx) {
    return tx.inventory.findUnique({
      where: { product_id: productId },
    });
  }

  async consume(order, attempt, holds, stocks, tx) {
    for (const hold of holds) {
      const weight = BigInt(hold.weight_grams);
      const stock = stocks.get(hold.product_id);

      await tx.inventory.update({
        where: { product_id: hold.product_id },
        data: {
          on_hand_grams: { decrement: weight },
          reserved_grams: { decrement: weight },
          updated_at: new Date(),
        },
      });

      await tx.stock_movements.create({
        data: {
          product_id: hold.product_id,
          order_id: order.id,
          kind: "sale",
          delta_grams: -weight,
          before_grams: stock.on_hand_grams,
          after_grams: stock.on_hand_grams - weight,
          reason: "Verified Maya sandbox payment.",
          reference: attempt.id,
        },
      });
    }

    await tx.inventory_reservations.updateMany({
      where: { order_id: order.id, state: "active" },
      data: { state: "committed", resolved_at: new Date() },
    });

    await tx.coupon_redemptions.updateMany({
      where: { order_id: order.id, state: "reserved" },
      data: { state: "committed" },
    });
  }

  due() {
    return this.db.payment_attempts.findMany({
      where: {
        state: { in: ["creating", "pending", "uncertain"] },
        updated_at: { lte: new Date(Date.now() - 30000) },
      },
      orderBy: { updated_at: "asc" },
      take: 10,
      select: { id: true },
    });
  }
}