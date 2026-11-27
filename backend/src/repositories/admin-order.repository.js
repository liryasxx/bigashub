import { OrderRepository } from "./order.repository.js";
import { notifyOrder } from "../utils/order-notifications.js";
import { recordAdminActivity } from "../utils/admin-activity.js";

const customer = {
  select: {
    display_name: true,
    email: true,
  },
};

export class AdminOrderRepository extends OrderRepository {
  admin(id, tx = this.db) {
    return tx.users.findUnique({
      where: { id },
      select: { role: true },
    });
  }

  async list({ page, limit, status, search }) {
    const where = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              {
                order_number: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                shipping_name: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.db.orders.findMany({
        where,
        include: { users: customer },
        orderBy: [
          { created_at: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.orders.count({ where }),
    ]);

    return {
      rows,
      meta: { page, limit, total },
    };
  }

  get(id, tx = this.db) {
    return tx.orders.findUnique({
      where: { id },
      include: {
        ...this.include,
        users: customer,
      },
    });
  }

  async lock(id, tx) {
    const rows = await tx.$queryRaw`
      SELECT id
      FROM orders
      WHERE id = ${id}::uuid
      FOR UPDATE
    `;

    return rows.length ? this.get(id, tx) : null;
  }

  verifiedPayment(order, tx) {
    return tx.payment_attempts.findFirst({
      where: {
        order_id: order.id,
        state: "succeeded",
        verified_at: { not: null },
        expected_amount_centavos: order.total_centavos,
        verified_amount_centavos: order.total_centavos,
        expected_currency: order.currency,
        verified_currency: order.currency,
        checkout_reference: { not: null },
        payment_reference: { not: null },
      },
      select: { id: true },
    });
  }

  async advance(order, nextStatus, actorId, reason, tx) {
    await tx.orders.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        updated_at: new Date(),
      },
    });

    await tx.order_status_history.create({
      data: {
        order_id: order.id,
        previous_status: order.status,
        next_status: nextStatus,
      actor_type: "admin", actor_id: actorId, reason,
    } });

    await notifyOrder(tx, order.id, nextStatus);
await recordAdminActivity(tx, actorId, { action: "order.status_changed", subjectId: order.id, subjectLabel: order.order_number, before: { status: order.status }, after: { status: nextStatus }, reason });

    return this.get(order.id, tx);
  }
}