import { AppError } from "../middleware/errors.js";

export class NotificationService {
  constructor(repo) {
    this.repo = repo;
  }

  async authorize(userId) {
    if (!(await this.repo.user(userId))) {
      throw new AppError(
        401,
        "UNAUTHENTICATED",
        "Please sign in to continue.",
      );
    }
  }

  async list(userId, query) {
    await this.authorize(userId);

    const result = await this.repo.list(userId, query);

    return {
      data: {
        unreadCount: result.unread,
        updatedAt: new Date().toISOString(),

        items: result.rows.map((row) => ({
          id: row.id,
          title: row.title,
          message: row.message,
          kind: row.kind,
          createdAt: row.created_at.toISOString(),
          readAt: row.read_at?.toISOString() || null,

          href:
            row.audience === "admin"
              ? `/admin?order=${row.order_id}`
              : `/orders/${row.order_id}`,
        })),
      },

      meta: {
        page: query.page,
        limit: query.limit,
        total: result.total,
      },
    };
  }

  async read(userId, id) {
    await this.authorize(userId);

    const result = await this.repo.read(userId, id);

    if (!result.row) {
      throw new AppError(
        404,
        "NOT_FOUND",
        "Notification not found.",
      );
    }

    return {
      id: result.row.id,
      readAt: result.row.read_at.toISOString(),
      unreadCount: result.unread,
    };
  }

  async readAll(userId) {
    await this.authorize(userId);

    return {
      unreadCount:
        (await this.repo.readAll(userId)).unread,
    };
  }
}