import { AppError } from "../middleware/errors.js";
import { FulfillmentPolicy } from "../patterns/fulfillment-policy.js";
import { orderDto } from "./order.service.js";

const dto = (order, detail = false) => ({
  ...orderDto(order, detail),
  customer: {
    displayName: order.users.display_name,
    email: order.users.email,
  },
  recipientName: order.shipping_name,
  city: order.shipping_city,
  nextStatus: FulfillmentPolicy.next(order.status),
});

export class AdminOrderService {
  constructor(repo) {
    this.repo = repo;
  }

  async authorize(actorId, tx) {
    const user = await this.repo.admin(actorId, tx);

    if (user?.role !== "admin") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Administrator access is required.",
      );
    }
  }

  async list(actorId, query) {
    await this.authorize(actorId);

    const result = await this.repo.list(query);

    return {
      data: result.rows.map((order) => dto(order)),
      meta: result.meta,
    };
  }

  async detail(actorId, id) {
    await this.authorize(actorId);

    const order = await this.repo.get(id);

    if (!order) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }

    return dto(order, true);
  }

  update(actorId, id, { expectedStatus, nextStatus, reason }) {
    return this.repo.transaction(async (tx) => {
      await this.authorize(actorId, tx);

      const order = await this.repo.lock(id, tx);

      if (!order) {
        throw new AppError(404, "NOT_FOUND", "Order not found.");
      }

      if (FulfillmentPolicy.next(expectedStatus) !== nextStatus) {
        throw new AppError(
          409,
          "ORDER_TRANSITION_INVALID",
          "Move the order forward one step at a time.",
        );
      }

      if (
        order.status !== expectedStatus &&
        order.status !== nextStatus
      ) {
        throw new AppError(
          409,
          "ORDER_CHANGED",
          "This order changed. Refresh it before updating again.",
        );
      }

      const payment = await this.repo.verifiedPayment(order, tx);

      if (!payment) {
        throw new AppError(
          409,
          "PAYMENT_NOT_VERIFIED",
          "A verified Maya payment is required before fulfillment.",
        );
      }

      // Repeated submissions do not create another history entry.
      if (order.status === nextStatus) {
        return {
          order: dto(order, true),
          changed: false,
        };
      }

      const updated = await this.repo.advance(
        order,
        nextStatus,
        actorId,
        reason,
        tx,
      );

      return {
        order: dto(updated, true),
        changed: true,
      };
    });
  }
}