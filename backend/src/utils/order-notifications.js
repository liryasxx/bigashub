const messages = {
  new_order: {
    admin: [
      "New order",
      "A new rice order is awaiting payment.",
    ],
  },

  payment_confirmed: {
    customer: [
      "Payment confirmed",
      "Your Maya sandbox payment was verified. Your order is ready for preparation.",
    ],
    admin: [
      "Paid order ready",
      "Payment was verified. This rice order is ready for preparation.",
    ],
  },

  processing: {
    customer: [
      "We’re preparing your rice",
      "Your order is being prepared for delivery.",
    ],
  },

  shipped: {
    customer: [
      "Your rice is on the way",
      "Your order has been dispatched for delivery.",
    ],
  },

  delivered: {
    customer: [
      "Order delivered",
      "Your rice order has been marked delivered. Thank you for shopping with BigasHub.",
    ],
  },

  payment_review: {
    customer: [
      "Payment needs review",
      "Your order needs a payment or reservation review. Open the order for its current status.",
    ],
    admin: [
      "Order needs review",
      "Review this order’s payment or rice reservation before fulfillment.",
    ],
  },
};

export async function notifyOrder(tx, orderId, kind) {
  const copy = messages[kind];

  if (!copy) return;

  const order = await tx.orders.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      user_id: true,
      order_number: true,
    },
  });

  const eventKey = `${orderId}:${kind}`;

  for (
    const [audience, [title, message]]
    of Object.entries(copy)
  ) {
    await tx.$executeRaw`
      INSERT INTO app_private.notifications (
        user_id,
        order_id,
        audience,
        event_key,
        kind,
        title,
        message
      )
      SELECT
        u.id,
        ${orderId}::uuid,
        ${audience},
        ${eventKey},
        ${kind},
        ${title},
        ${order.order_number + ": " + message}
      FROM public.users u
      WHERE (
        ${audience} = 'customer'
        AND u.id = ${order.user_id}::uuid
      )
      OR (
        ${audience} = 'admin'
        AND u.role = 'admin'
        AND (
          ${kind} <> 'payment_confirmed'
          OR u.id <> ${order.user_id}::uuid
        )
      )
      ON CONFLICT (
        user_id,
        audience,
        event_key
      ) DO NOTHING
    `;
  }
}