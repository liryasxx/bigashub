export class AdminCouponRepository {
  async lockForDelete(id, tx) {
    await tx.$queryRaw`
      SELECT id
      FROM coupons
      WHERE id=${id}::uuid
      FOR UPDATE
    `;

    return this.get(id, tx);
  }

  async hasHistory(row, tx) {
    const checks = await Promise.all([
      tx.coupon_redemptions.findFirst({
        where: { coupon_id: row.id },
        select: { id: true },
      }),
      tx.orders.findFirst({
        where: { coupon_code_snapshot: row.code },
        select: { id: true },
      }),
    ]);

    return checks.some(Boolean);
  }

  remove(id, tx) {
    return tx.coupons.delete({
      where: { id },
    });
  }
  constructor(db) {
    this.db = db;
  }

  transaction(work) {
    return this.db.$transaction(work, {
      maxWait: 10000,
      timeout: 30000,
    });
  }

  admin(id, tx = this.db) {
    return tx.users.findUnique({
      where: { id },
      select: { role: true },
    });
  }

  async list({ page, limit, search, active }) {
    const where = {
      ...(search
        ? { code: { contains: search, mode: "insensitive" } }
        : {}),

      ...(active !== undefined
        ? { active: active === "true" }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.db.coupons.findMany({
        where,
        orderBy: [
          { starts_at: "desc" },
          { id: "asc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),

      this.db.coupons.count({ where }),
    ]);

    return {
      rows,
      meta: { total, page, limit },
    };
  }

  get(id, tx = this.db) {
    return tx.coupons.findUnique({ where: { id } });
  }

  async lock(id, tx) {
    await tx.$queryRaw`
      SELECT id FROM coupons
      WHERE id=${id}::uuid
      FOR NO KEY UPDATE
    `;

    return this.get(id, tx);
  }

  async usage(ids, tx = this.db) {
    const counts = new Map(
      ids.map((id) => [
        id,
        { committed: 0, reserved: 0 },
      ]),
    );

    if (!ids.length) return counts;

    const groups = await tx.coupon_redemptions.groupBy({
      by: ["coupon_id", "state"],
      where: {
        coupon_id: { in: ids },
        state: { in: ["reserved", "committed"] },
      },
      _count: { _all: true },
    });

    for (const row of groups) {
      counts.get(row.coupon_id)[row.state] = row._count._all;
    }

    return counts;
  }

  customerUsage(id, tx) {
    return tx.coupon_redemptions.groupBy({
      by: ["user_id"],
      where: {
        coupon_id: id,
        state: { in: ["reserved", "committed"] },
      },
      _count: { _all: true },
    });
  }

  create(data, tx) {
    return tx.coupons.create({ data });
  }

  update(id, data, tx) {
    return tx.coupons.update({
      where: { id },
      data,
    });
  }
}