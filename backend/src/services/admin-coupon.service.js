import { createHash } from "node:crypto";
import { AppError } from "../middleware/errors.js";
import {
  recordAdminActivity,
  couponActivity,
} from "../utils/admin-activity.js";

const revision = (row) =>
  createHash("sha256")
    .update(
      JSON.stringify([
        row.id,
        row.code,
        row.type,
        row.value,
        row.min_spend_centavos,
        row.starts_at.toISOString(),
        row.expires_at.toISOString(),
        row.total_limit,
        row.per_customer_limit,
        row.active,
      ]),
    )
    .digest("hex");

function dto(row, usage = { committed: 0, reserved: 0 }) {
  const used = usage.committed + usage.reserved;
  const now = new Date();

  return {
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value,
    minSpendCentavos: row.min_spend_centavos,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    totalLimit: row.total_limit,
    perCustomerLimit: row.per_customer_limit,
    active: row.active,

    committedUses: usage.committed,
    reservedUses: usage.reserved,
    remainingUses: Math.max(0, row.total_limit - used),
    revision: revision(row),

    status: !row.active
      ? "inactive"
      : row.expires_at <= now
        ? "expired"
        : row.starts_at > now
          ? "scheduled"
          : used >= row.total_limit
            ? "exhausted"
            : "active",
  };
}

const fields = (input) => ({
  code: input.code,
  type: input.type,
  value: input.value,
  min_spend_centavos: input.minSpendCentavos,
  starts_at: new Date(input.startsAt),
  expires_at: new Date(input.expiresAt),
  total_limit: input.totalLimit,
  per_customer_limit: input.perCustomerLimit,
  active: input.active,
});

export class AdminCouponService {
  async remove(actorId, id, expectedRevision) {
    const message =
      "This coupon has order or redemption history. " +
      "Edit it and turn off Coupon enabled instead.";

    try {
      await this.repo.transaction(async (tx) => {
        await this.authorize(actorId, tx);

        const current = await this.repo.lockForDelete(id, tx);

        if (!current) {
          throw new AppError(
            404,
            "NOT_FOUND",
            "Coupon not found.",
          );
        }

        if (revision(current) !== expectedRevision) {
          throw new AppError(
            409,
            "COUPON_CHANGED",
            "This coupon changed. Refresh coupons before deleting it.",
          );
        }

        if (await this.repo.hasHistory(current, tx)) {
          throw new AppError(
            409,
            "COUPON_IN_USE",
            message,
          );
        }

        await this.repo.remove(id, tx);

        await recordAdminActivity(tx, actorId, {
          action: "coupon.deleted",
          subjectId: id,
          subjectLabel: current.code,
          before: couponActivity(current),
          reason: "Unused coupon deleted.",
        });
      });
    } catch (error) {
      if (error.code === "P2003") {
        throw new AppError(
          409,
          "COUPON_IN_USE",
          message,
        );
      }

      throw error;
    }
  }
  constructor(repo) {
    this.repo = repo;
  }

  async authorize(actorId, tx) {
    if ((await this.repo.admin(actorId, tx))?.role !== "admin") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Administrator access is required.",
      );
    }
  }

  async list(actorId, query) {
    await this.authorize(actorId);

    const result = await this.repo.list(query);

    const usage = await this.repo.usage(
      result.rows.map((row) => row.id),
    );

    return {
      data: result.rows.map((row) =>
        dto(row, usage.get(row.id)),
      ),
      meta: result.meta,
    };
  }

  async detail(actorId, id) {
    await this.authorize(actorId);

    const row = await this.repo.get(id);

    if (!row) {
      throw new AppError(
        404,
        "NOT_FOUND",
        "Coupon not found.",
      );
    }

    const usage = await this.repo.usage([id]);

    return dto(row, usage.get(id));
  }

  async save(actorId, input, id) {
    try {
      return await this.repo.transaction(async (tx) => {
        await this.authorize(actorId, tx);

        let before = null;

        if (id) {
          const current = await this.repo.lock(id, tx);

          if (!current) {
            throw new AppError(
              404,
              "NOT_FOUND",
              "Coupon not found.",
            );
          }

          if (current.code !== input.code) {
            throw new AppError(
              409,
              "COUPON_CODE_FIXED",
              "Create another coupon to use a different code.",
            );
          }

          if (revision(current) !== input.expectedRevision) {
            throw new AppError(
              409,
              "COUPON_CHANGED",
              "This coupon changed. Close the editor, refresh coupons and open it again.",
            );
          }

          const usage = await this.repo.customerUsage(id, tx);

          const total = usage.reduce(
            (sum, row) => sum + row._count._all,
            0,
          );

          const largest = usage.reduce(
            (max, row) => Math.max(max, row._count._all),
            0,
          );

          if (
            input.totalLimit < total ||
            input.perCustomerLimit < largest
          ) {
            throw new AppError(
              409,
              "COUPON_LIMIT_USED",
              "Limits cannot be lower than paid and reserved coupon uses.",
            );
          }

          before = couponActivity(current);
        }

        if (
          (!id || input.active) &&
          Date.parse(input.expiresAt) <= Date.now()
        ) {
          throw new AppError(
            422,
            "COUPON_DATE_INVALID",
            "Choose a future expiry before creating or enabling this coupon.",
          );
        }

        const row = id
          ? await this.repo.update(id, fields(input), tx)
          : await this.repo.create(fields(input), tx);

        await recordAdminActivity(tx, actorId, {
          action: id ? "coupon.updated" : "coupon.created",
          subjectId: row.id,
          subjectLabel: row.code,
          before,
          after: couponActivity(row),
        });

        const usage = await this.repo.usage([row.id], tx);

        return dto(row, usage.get(row.id));
      });
    } catch (error) {
      if (error.code === "P2002") {
        throw new AppError(
          409,
          "COUPON_EXISTS",
          "That coupon code already exists.",
        );
      }

      throw error;
    }
  }
}