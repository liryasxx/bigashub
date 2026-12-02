export class AdminProductRepository {
  async hasHistory(id, tx) {
    const checks = await Promise.all([
      tx.cart_items.findFirst({
        where: { product_id: id },
        select: { id: true },
      }),
      tx.order_items.findFirst({
        where: { product_id: id },
        select: { id: true },
      }),
      tx.inventory_reservations.findFirst({
        where: { product_id: id },
        select: { id: true },
      }),
      tx.stock_movements.findFirst({
        where: { product_id: id },
        select: { id: true },
      }),
    ]);

    return checks.some(Boolean);
  }

  async remove(id, tx) {
    await tx.price_tiers.deleteMany({
      where: { product_id: id },
    });

    await tx.pack_options.deleteMany({
      where: { product_id: id },
    });

    await tx.inventory.deleteMany({
      where: { product_id: id },
    });

    await tx.products.delete({
      where: { id },
    });
  }
  constructor(db) {
    this.db = db;
  }

  include = {
    categories: true,
    inventory: true,
    pack_options: {
      orderBy: { weight_grams: "asc" },
    },
    price_tiers: {
      where: { active: true },
      orderBy: { min_weight_grams: "asc" },
    },
  };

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

  category(id, tx) {
    return tx.categories.findUnique({ where: { id } });
  }

  categories() {
    return this.db.categories.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    });
  }

  async list({ page, limit, search, active }) {
    const where = {
      ...(active !== undefined
        ? { active: active === "true" }
        : {}),

      ...(search
        ? {
            OR: [
              {
                name: {
                  contains: search,
                  mode: "insensitive",
                },
              },
              {
                sku: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.db.products.findMany({
        where,
        include: this.include,
        orderBy: [
          { created_at: "desc" },
          { id: "asc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),

      this.db.products.count({ where }),
    ]);

    return {
      rows,
      meta: { total, page, limit },
    };
  }

  get(id, tx = this.db) {
    return tx.products.findUnique({
      where: { id },
      include: this.include,
    });
  }

  async lock(id, tx) {
    // Checkout uses this inventory lock too.
    await tx.$queryRaw`
      SELECT product_id FROM inventory
      WHERE product_id=${id}::uuid
      FOR UPDATE
    `;

    await tx.$queryRaw`
      SELECT id FROM products
      WHERE id=${id}::uuid
      FOR UPDATE
    `;

    return this.get(id, tx);
  }

  create(data, tx) {
    return tx.products.create({
      data,
      include: this.include,
    });
  }

  update(id, data, tx) {
    return tx.products.update({
      where: { id },
      data,
    });
  }

  pack(productId, weight, active, tx) {
    return tx.pack_options.upsert({
      where: {
        product_id_weight_grams: {
          product_id: productId,
          weight_grams: weight,
        },
      },

      create: {
        product_id: productId,
        weight_grams: weight,
        label: `${weight / 1000} kg${weight >= 25000 ? " sack" : ""}`,
        active,
      },

      update: { active },
    });
  }
}