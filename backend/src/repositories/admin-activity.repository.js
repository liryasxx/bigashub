export class AdminActivityRepository {
  constructor(db) {
    this.db = db;
  }

  transaction(work) {
    return this.db.$transaction(work, {
      isolationLevel: "RepeatableRead",
      maxWait: 10000,
      timeout: 30000,
    });
  }

  admin(id, tx) {
    return tx.users.findUnique({
      where: { id },
      select: {
        role: true,
        display_name: true,
      },
    });
  }

  async list(
    { page, limit, category, search, from, to },
    tx,
  ) {
    const group = category || null;

    const pattern = search
      ? `%${search.replace(/[\\%_]/g, "\\$&")}%`
      : null;

    const start = from
      ? new Date(`${from}T00:00:00+08:00`)
      : null;

    const end = to
      ? new Date(
          +new Date(`${to}T00:00:00+08:00`) + 86400000,
        )
      : null;

    const rows = await tx.$queryRaw`
      SELECT
        id,
        actor_id AS "actorId",
        actor_name AS "actorName",
        category,
        action,
        subject_id AS "subjectId",
        subject_label AS "subjectLabel",
        before_values AS "before",
        after_values AS "after",
        reason,
        created_at AS "createdAt"
      FROM app_private.admin_activity
      WHERE
        (${group}::text IS NULL OR category = ${group})
        AND (
          ${pattern}::text IS NULL
          OR actor_name ILIKE ${pattern}
          OR subject_label ILIKE ${pattern}
        )
        AND (
          ${start}::timestamptz IS NULL
          OR created_at >= ${start}
        )
        AND (
          ${end}::timestamptz IS NULL
          OR created_at < ${end}
        )
      ORDER BY created_at DESC, id DESC
      LIMIT ${limit}
      OFFSET ${(page - 1) * limit}
    `;

    const [count] = await tx.$queryRaw`
      SELECT count(*) AS total
      FROM app_private.admin_activity
      WHERE
        (${group}::text IS NULL OR category = ${group})
        AND (
          ${pattern}::text IS NULL
          OR actor_name ILIKE ${pattern}
          OR subject_label ILIKE ${pattern}
        )
        AND (
          ${start}::timestamptz IS NULL
          OR created_at >= ${start}
        )
        AND (
          ${end}::timestamptz IS NULL
          OR created_at < ${end}
        )
    `;

    return {
      data: rows,
      meta: {
        page,
        limit,
        total: Number(count.total),
      },
    };
  }
}