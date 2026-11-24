import { OrderPolicyFactory } from "../patterns/order-lifecycle.js";

export class ReservationService {
  constructor(repo) {
    this.repo = repo;
  }

  async expireOne(id) {
    return this.repo.transaction(async (tx) => {
      const order = await this.repo.lockDue(id, tx);

      if (!order) {
        return false;
      }

      const policy = OrderPolicyFactory.forOrder(order);

      if (!policy.canExpire(order, new Date())) {
        return false;
      }

      await this.repo.release(
        order,
        "expired",
        null,
        "The payment reservation period ended.",
        tx,
      );

      return true;
    });
  }

  async expireDue() {
    const dueOrders = await this.repo.due();
    let expired = 0;

    for (const order of dueOrders) {
      if (await this.expireOne(order.id)) {
        expired++;
      }
    }

    return expired;
  }
}