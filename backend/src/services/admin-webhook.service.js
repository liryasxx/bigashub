import { AppError } from "../middleware/errors.js";

const iso = (value) =>
  value ? value.toISOString() : null;

export class AdminWebhookService {
  constructor(repo) {
    this.repo = repo;
  }

  async list(actorId, query) {
    if ((await this.repo.admin(actorId))?.role !== "admin") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Administrator access is required.",
      );
    }

    const result = await this.repo.list(query);

    const counts = {
      total: 0,
      received: 0,
      processing: 0,
      processed: 0,
      retry: 0,
      review: 0,
      ignored: 0,
    };

    for (const group of result.groups) {
      counts[group.processing_state] = group._count._all;
      counts.total += group._count._all;
    }

    return {
      data: {
        updatedAt: new Date().toISOString(),
        counts,

        events: result.rows.map((row) => {
          const payment = row.payment_attempts;

          return {
            id: row.id,
            eventType: row.event_type,
            state: row.processing_state,
            attempts: row.attempts,
            lastErrorCode: row.last_error_code,
            receivedAt: iso(row.received_at),
            signatureVerifiedAt: iso(
              row.signature_verified_at,
            ),
            processedAt: iso(row.processed_at),
            nextAttemptAt: iso(row.next_attempt_at),
            lockedUntil: iso(row.locked_until),

            payment: payment
              ? {
                  id: payment.id,
                  state: payment.state,
                  verifiedAt: iso(payment.verified_at),
                }
              : null,

            order: payment
              ? {
                  id: payment.orders.id,
                  orderNumber:
                    payment.orders.order_number,
                  status: payment.orders.status,
                }
              : null,
          };
        }),
      },

      meta: {
        page: query.page,
        limit: query.limit,
        total: result.total,
      },
    };
  }
}