export class OrderLifecyclePolicy {
  constructor() {
    if (new.target === OrderLifecyclePolicy) {
      throw new Error("OrderLifecyclePolicy is abstract.");
    }
  }

  canCancel() {
    throw new Error("Implement canCancel(order).");
  }

  canExpire() {
    throw new Error("Implement canExpire(order, now).");
  }
}

const paymentUnresolved = (order) =>
  order.payment_attempts.some((payment) =>
    [
      "creating",
      "pending",
      "uncertain",
      "succeeded",
      "mismatch",
    ].includes(payment.state),
  );

export class PendingPaymentPolicy extends OrderLifecyclePolicy {
  canCancel(order) {
    return !paymentUnresolved(order);
  }

  canExpire(order, now) {
    return order.expires_at <= now && !paymentUnresolved(order);
  }
}

export class ClosedOrderPolicy extends OrderLifecyclePolicy {
  canCancel() {
    return false;
  }

  canExpire() {
    return false;
  }
}

export class OrderPolicyFactory {
  static forOrder(order) {
    return order.status === "pending_payment"
      ? new PendingPaymentPolicy()
      : new ClosedOrderPolicy();
  }
}