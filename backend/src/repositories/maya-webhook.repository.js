import { notifyOrder } from "../utils/order-notifications.js";

const ACTIVE = ["creating", "pending", "uncertain"];

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class MayaWebhookRepository {
  constructor(db) {
    this.db = db;
  }

  candidates(paymentId, reference) {
    return this.db.payment_attempts.findMany({
      where: {
        OR: [
          { checkout_reference: paymentId },
          { payment_reference: paymentId },
          ...(UUID.test(reference || "") ? [{ id: reference }] : []),
        ],
      },
      take: 2,
    });
  }

  attempt(id) {
    return this.db.payment_attempts.findUnique({
      where: { id },
    });
  }

  async save(data) {
    try {
      const event = await this.db.webhook_events.create({ data });

      return {
        duplicate: false,
        event,
      };
    } catch (error) {
      if (error.code !== "P2002") {
        throw error;
      }

      const event = await this.db.webhook_events.findUnique({
        where: {
          provider_provider_event_key: {
            provider: "maya",
            provider_event_key: data.provider_event_key,
          },
        },
      });

      if (!event) {
        throw error;
      }

      return {
        duplicate: true,
        event,
      };
    }
  }

  claim() {
    return this.db.$queryRaw`
      WITH ready AS (
        SELECT id
        FROM webhook_events
        WHERE provider = 'maya'
          AND processing_state IN ('received', 'retry', 'processing')
          AND (
            next_attempt_at IS NULL
            OR next_attempt_at <= CURRENT_TIMESTAMP
          )
          AND (
            locked_until IS NULL
            OR locked_until <= CURRENT_TIMESTAMP
          )
        ORDER BY received_at, id
        LIMIT 10
        FOR UPDATE SKIP LOCKED
      )
      UPDATE webhook_events AS event
      SET
        processing_state = 'processing',
        attempts = event.attempts + 1,
        locked_until = CURRENT_TIMESTAMP + INTERVAL '60 seconds'
      FROM ready
      WHERE event.id = ready.id
      RETURNING event.*
    `;
  }

  async finish(event, state, code = null, delayMs = null) {
    const done = ["processed", "ignored"].includes(state);

    const count = await this.db.$executeRaw`
      UPDATE webhook_events
      SET
        processing_state = ${state},
        locked_until = NULL,
        last_error_code = ${code},
        next_attempt_at = CASE
          WHEN ${delayMs}::integer IS NULL THEN NULL
          ELSE CURRENT_TIMESTAMP
            + ${delayMs}::integer * INTERVAL '1 millisecond'
        END,
        processed_at = CASE
          WHEN ${done}::boolean THEN CURRENT_TIMESTAMP
          ELSE NULL
        END
      WHERE id = ${event.id}::uuid
        AND attempts = ${event.attempts}::integer
        AND processing_state = 'processing'
    `;

    return { count };
  }

  attach(event, attemptId) {
    return this.db.webhook_events.updateMany({
      where: {
        id: event.id,
        attempts: event.attempts,
        processing_state: "processing",
      },
      data: {
        payment_attempt_id: attemptId,
      },
    });
  }

  recordLatePayment(attemptId, payment, amount) {
    return this.db.$transaction(
      async (tx) => {
        const initial = await tx.payment_attempts.findUnique({
          where: { id: attemptId },
        });

        await tx.$queryRaw`
          SELECT id
          FROM orders
          WHERE id = ${initial.order_id}::uuid
          FOR UPDATE
        `;

        const attempt = await tx.payment_attempts.findUnique({
          where: { id: attemptId },
        });

        if (attempt.state === "succeeded") {
          return;
        }

        const order = await tx.orders.findUnique({
          where: { id: attempt.order_id },
        });

        if (
          ACTIVE.includes(attempt.state) ||
          payment.reference !== attempt.id ||
          (attempt.checkout_reference &&
            attempt.checkout_reference !== payment.id) ||
          amount !== attempt.expected_amount_centavos ||
          payment.currency !== attempt.expected_currency ||
          order.total_centavos !== amount ||
          order.currency !== payment.currency
        ) {
          throw new Error("Late payment needs review.");
        }

        await tx.payment_attempts.updateMany({
          where: {
            order_id: order.id,
            state: { in: ACTIVE },
          },
          data: {
            state: "mismatch",
            error_code: "LATE_PAYMENT_REVIEW",
            updated_at: new Date(),
          },
        });

        await tx.payment_attempts.update({
          where: { id: attemptId },
          data: {
            state: "succeeded",
            checkout_reference: payment.id,
            payment_reference: payment.id,
            verified_amount_centavos: amount,
            verified_currency: payment.currency,
            verified_at: new Date(),
            updated_at: new Date(),
            error_code: "LATE_PAYMENT_REVIEW",
          },
        });

        if (order.status !== "payment_review") {
          await tx.orders.update({
            where: { id: order.id },
            data: {
              status: "payment_review",
              updated_at: new Date(),
            },
          });

          await tx.order_status_history.create({
            data: {
              order_id: order.id,
              previous_status: order.status,
              next_status: "payment_review",
              actor_type: "maya",
              payment_attempt_id: attemptId,
              reason:
                "A late payment was verified after its attempt closed. " +
                "Review fulfillment or refund; stock was not deducted again.",
            },
          });
        }
            await notifyOrder(
        tx,
        order.id,
        "payment_review",
      );
    }, { maxWait: 10000, timeout: 30000 });
  }
}
