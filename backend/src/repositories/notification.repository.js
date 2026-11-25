import { Prisma } from "@prisma/client";

export class NotificationRepository {
  constructor(db) {
    this.db = db;
  }

  user(id) {
    return this.db.users.findUnique({
      where: { id },
      select: { id: true },
    });
  }

  visible(userId) {
    return Prisma.sql`
      n.user_id = ${userId}::uuid
      AND (
        (
          n.audience = 'customer'
          AND o.user_id = ${userId}::uuid
        )
        OR (
          n.audience = 'admin'
          AND EXISTS (
            SELECT 1
            FROM public.users u
            WHERE u.id = ${userId}::uuid
              AND u.role = 'admin'
          )
        )
      )
    `;
  }

  async counts(userId, tx) {
    const [row] = await tx.$queryRaw`
      SELECT
        COUNT(*)::integer AS total,
        COUNT(*) FILTER (
          WHERE n.read_at IS NULL
        )::integer AS unread
      FROM app_private.notifications n
      JOIN public.orders o ON o.id = n.order_id
      WHERE ${this.visible(userId)}
    `;

    return row;
  }

  list(userId, { page, limit }) {
    return this.db.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw`
          SELECT
            n.id,
            n.order_id,
            n.audience,
            n.kind,
            n.title,
            n.message,
            n.created_at,
            n.read_at
          FROM app_private.notifications n
          JOIN public.orders o ON o.id = n.order_id
          WHERE ${this.visible(userId)}
          ORDER BY n.created_at DESC, n.id DESC
          LIMIT ${limit}
          OFFSET ${(page - 1) * limit}
        `;

        return {
          rows,
          ...(await this.counts(userId, tx)),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  read(userId, id) {
    return this.db.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw`
        UPDATE app_private.notifications n
        SET read_at = COALESCE(
          n.read_at,
          CURRENT_TIMESTAMP
        )
        FROM public.orders o
        WHERE o.id = n.order_id
          AND n.id = ${id}::uuid
          AND ${this.visible(userId)}
        RETURNING n.id, n.read_at
      `;

      return {
        row,
        ...(await this.counts(userId, tx)),
      };
    });
  }

  readAll(userId) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE app_private.notifications n
        SET read_at = CURRENT_TIMESTAMP
        FROM public.orders o
        WHERE o.id = n.order_id
          AND n.read_at IS NULL
          AND ${this.visible(userId)}
      `;

      return this.counts(userId, tx);
    });
  }
}