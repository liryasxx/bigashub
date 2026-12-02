import { AppError } from "../middleware/errors.js";

const categories = {
  "product.deleted": "products",
  "coupon.deleted": "coupons",
  "product.created": "products",
  "product.updated": "products",
  "coupon.created": "coupons",
  "coupon.updated": "coupons",
  "inventory.adjusted": "inventory",
  "order.status_changed": "orders",
  "auth.login": "account",
};

export function productActivity(row) {
  return {
    name: row.name,
    sku: row.sku,
    categoryId: row.category_id,
    categoryName: row.categories.name,
    description: row.description,
    imageUrl: row.image_url,
    priceCentavosPerKg: row.base_price_centavos_per_kg,
    active: row.active,
    version: row.version,
    packWeights: row.pack_options
      .filter((pack) => pack.active)
      .map((pack) => pack.weight_grams)
      .sort((a, b) => a - b),
  };
}

export function couponActivity(row) {
  return {
    code: row.code,
    type: row.type,
    value: row.value,
    minSpendCentavos: row.min_spend_centavos,
    startsAt: row.starts_at.toISOString(),
    expiresAt: row.expires_at.toISOString(),
    totalLimit: row.total_limit,
    perCustomerLimit: row.per_customer_limit,
    active: row.active,
  };
}

export async function recordAdminActivity(
  tx,
  actorId,
  {
    action,
    subjectId,
    subjectLabel,
    before = null,
    after = null,
    reason = null,
  },
) {
  const category = categories[action];

  if (!category) {
    throw new Error("Unsupported admin activity.");
  }

  const actor = await tx.users.findUnique({
    where: { id: actorId },
    select: {
      role: true,
      display_name: true,
    },
  });

  if (actor?.role !== "admin") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Administrator access is required.",
    );
  }

  await tx.$executeRaw`
    INSERT INTO app_private.admin_activity (
      actor_id,
      actor_name,
      category,
      action,
      subject_id,
      subject_label,
      before_values,
      after_values,
      reason
    )
    VALUES (
      ${actorId}::uuid,
      ${actor.display_name},
      ${category},
      ${action},
      ${subjectId}::uuid,
      ${subjectLabel},
      ${before === null ? null : JSON.stringify(before)}::jsonb,
      ${after === null ? null : JSON.stringify(after)}::jsonb,
      ${reason}
    )
  `;
}