export class OrderRepository {
  constructor(db) {
    this.db = db;
  }

  transaction(work) {
    return this.db.$transaction(work, {
      maxWait: 10000,
      timeout: 30000,
    });
  }

  async lockCart(userId, tx) {
    await tx.carts.upsert({
      where: { user_id: userId },
      create: { user_id: userId },
      update: {},
    });

    await tx.$queryRaw`
      SELECT id
      FROM carts
      WHERE user_id = ${userId}::uuid
      FOR UPDATE
    `;

    return tx.carts.findUnique({
      where: { user_id: userId },
      include: {
        cart_items: {
          orderBy: { id: "asc" },
        },
      },
    });
  }

  async lockInventory(productIds, tx) {
    for (const id of [...new Set(productIds)].sort()) {
      await tx.$queryRaw`
        SELECT product_id
        FROM inventory
        WHERE product_id = ${id}::uuid
        FOR UPDATE
      `;
    }
  }

  async lockCoupon(code, tx) {
    if (!code) return null;

    const rows = await tx.$queryRaw`
      SELECT *
      FROM coupons
      WHERE code = ${code}
      FOR NO KEY UPDATE
    `;

    return rows[0] || null;
  }

  idempotency(userId, key, tx) {
    return tx.idempotency_requests.findUnique({
      where: {
        user_id_scope_key: {
          user_id: userId,
          scope: "checkout",
          key,
        },
      },
    });
  }

  remember(userId, key, hash, orderId, tx) {
    return tx.idempotency_requests.create({
      data: {
        user_id: userId,
        scope: "checkout",
        key,
        request_sha256: hash,
        order_id: orderId,
      },
    });
  }

  create(data, tx) {
    return tx.orders.create({ data });
  }

  async reserve(orderId, weights, expiresAt, tx) {
    const sortedWeights = [...weights].sort(([a], [b]) =>
      a.localeCompare(b),
    );

    for (const [productId, weight] of sortedWeights) {
      await tx.inventory.update({
        where: { product_id: productId },
        data: {
          reserved_grams: {
            increment: BigInt(weight),
          },
          updated_at: new Date(),
        },
      });

      await tx.inventory_reservations.create({
        data: {
          order_id: orderId,
          product_id: productId,
          weight_grams: weight,
          generation: 1,
          state: "active",
          expires_at: expiresAt,
        },
      });
    }
  }

  reserveCoupon(couponId, orderId, userId, expiresAt, tx) {
    return tx.coupon_redemptions.create({
      data: {
        coupon_id: couponId,
        order_id: orderId,
        user_id: userId,
        generation: 1,
        state: "reserved",
        expires_at: expiresAt,
      },
    });
  }

  async clearCart(cart, tx) {
    await tx.cart_items.deleteMany({
      where: { cart_id: cart.id },
    });

    await tx.carts.update({
      where: { id: cart.id },
      data: {
        version: { increment: 1 },
        updated_at: new Date(),
      },
    });
  }

  include = {
    order_items: {
      orderBy: { id: "asc" },
    },
    order_status_history: {
      orderBy: [
        { created_at: "asc" },
        { id: "asc" },
      ],
    },
    payment_attempts: {
  select: {
    id: true,
    provider: true,
    state: true,
    expected_amount_centavos: true,
    expected_currency: true,
    verified_amount_centavos: true,
    verified_currency: true,
    verified_at: true,
    checkout_reference: true,
    payment_reference: true,
  },
},
  };

  owned(id, userId, tx = this.db) {
    return tx.orders.findFirst({
      where: {
        id,
        user_id: userId,
      },
      include: this.include,
    });
  }

  async lockOwned(id, userId, tx) {
    const rows = await tx.$queryRaw`
      SELECT id
      FROM orders
      WHERE id = ${id}::uuid
        AND user_id = ${userId}::uuid
      FOR UPDATE
    `;

    return rows.length
      ? this.owned(id, userId, tx)
      : null;
  }

  async list(userId, { page, limit }) {
    const where = { user_id: userId };

    const [rows, total] = await Promise.all([
      this.db.orders.findMany({
        where,
        orderBy: [
          { created_at: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.orders.count({ where }),
    ]);

    return {
      rows,
      meta: { total, page, limit },
    };
  }

  history(orderId, previous, next, actorId, reason, tx) {
    return tx.order_status_history.create({
      data: {
        order_id: orderId,
        previous_status: previous,
        next_status: next,
        actor_type: actorId ? "customer" : "system",
        actor_id: actorId || null,
        reason,
      },
    });
  }

  due(limit = 50) {
    return this.db.orders.findMany({
      where: {
        status: "pending_payment",
        expires_at: { lte: new Date() },
        payment_attempts: {
          none: {
            state: {
              in: [
                "creating",
                "pending",
                "uncertain",
                "succeeded",
                "mismatch",
              ],
            },
          },
        },
      },
      orderBy: [
        { expires_at: "asc" },
        { id: "asc" },
      ],
      take: limit,
      select: { id: true },
    });
  }

  async lockDue(id, tx) {
    const rows = await tx.$queryRaw`
      SELECT id
      FROM orders
      WHERE id = ${id}::uuid
        AND status = 'pending_payment'
        AND expires_at <= CURRENT_TIMESTAMP
      FOR UPDATE SKIP LOCKED
    `;

    return rows.length
      ? tx.orders.findUnique({
          where: { id },
          include: this.include,
        })
      : null;
  }

  async release(order, status, actorId, reason, tx) {
    const active = await tx.inventory_reservations.findMany({
      where: {
        order_id: order.id,
        state: "active",
      },
      orderBy: { product_id: "asc" },
    });

    await this.lockInventory(
      active.map((reservation) => reservation.product_id),
      tx,
    );

    for (const reservation of active) {
      await tx.inventory.update({
        where: {
          product_id: reservation.product_id,
        },
        data: {
          reserved_grams: {
            decrement: BigInt(reservation.weight_grams),
          },
          updated_at: new Date(),
        },
      });
    }

    const now = new Date();

    await tx.inventory_reservations.updateMany({
      where: {
        order_id: order.id,
        state: "active",
      },
      data: {
        state: "released",
        resolved_at: now,
      },
    });

    await tx.coupon_redemptions.updateMany({
      where: {
        order_id: order.id,
        state: "reserved",
      },
      data: {
        state: "released",
      },
    });

    await tx.orders.update({
      where: { id: order.id },
      data: {
        status,
        updated_at: now,
      },
    });

    await this.history(
      order.id,
      order.status,
      status,
      actorId,
      reason,
      tx,
    );
  }
}