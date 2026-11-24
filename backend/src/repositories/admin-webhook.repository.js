export class AdminWebhookRepository {
  constructor(db) {
    this.db = db;
  }

  admin(id) {
    return this.db.users.findUnique({
      where: { id },
      select: { role: true },
    });
  }

  async list({ page, limit, state }) {
    const where = {
      provider: "maya",
      ...(state ? { processing_state: state } : {}),
    };

    const [rows, total, groups] = await this.db.$transaction(
      [
        this.db.webhook_events.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [
            { received_at: "desc" },
            { id: "desc" },
          ],
          select: {
            id: true,
            event_type: true,
            processing_state: true,
            attempts: true,
            received_at: true,
            signature_verified_at: true,
            processed_at: true,
            next_attempt_at: true,
            locked_until: true,
            last_error_code: true,

            payment_attempts: {
              select: {
                id: true,
                state: true,
                verified_at: true,
                orders: {
                  select: {
                    id: true,
                    order_number: true,
                    status: true,
                  },
                },
              },
            },
          },
        }),

        this.db.webhook_events.count({ where }),

        this.db.webhook_events.groupBy({
          by: ["processing_state"],
          where: { provider: "maya" },
          _count: { _all: true },
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    );

    return { rows, total, groups };
  }
}