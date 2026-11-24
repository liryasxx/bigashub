export class CatalogRepository {
  constructor(db) {
    this.db = db;
  }
  include = {
    pack_options: { where: { active: true }, orderBy: { weight_grams: "asc" } },
    price_tiers: {
      where: { active: true },
      orderBy: { min_weight_grams: "asc" },
    },
    inventory: true,
    categories: true,
  };
  categories() {
    return this.db.categories.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    });
  }
  async list(q) {
    const where = {
      active: true,
      categories: { active: true },
      ...(q.search
        ? { name: { contains: q.search, mode: "insensitive" } }
        : {}),
      ...(q.categoryId ? { category_id: q.categoryId } : {}),
      ...(q.minPriceCentavosPerKg !== undefined ||
      q.maxPriceCentavosPerKg !== undefined
        ? {
            base_price_centavos_per_kg: {
              ...(q.minPriceCentavosPerKg !== undefined
                ? { gte: q.minPriceCentavosPerKg }
                : {}),
              ...(q.maxPriceCentavosPerKg !== undefined
                ? { lte: q.maxPriceCentavosPerKg }
                : {}),
            },
          }
        : {}),
    };
    if (q.inStock === "true")
      where.inventory = {
        on_hand_grams: { gt: this.db.inventory.fields.reserved_grams },
      };
    const orderBy =
      q.sort === "price_asc"
        ? { base_price_centavos_per_kg: "asc" }
        : q.sort === "price_desc"
          ? { base_price_centavos_per_kg: "desc" }
          : { created_at: "desc" };
    const [rows, total] = await Promise.all([
      this.db.products.findMany({
        where,
        orderBy: [orderBy, { id: "asc" }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        include: this.include,
      }),
      this.db.products.count({ where }),
    ]);
    return { rows, total };
  }
  detail(id) {
    return this.db.products.findFirst({
      where: { id, active: true, categories: { active: true } },
      include: this.include,
    });
  }
  packs(ids, db = this.db) {
    return db.pack_options.findMany({
      where: { id: { in: ids } },
      include: { products: { include: this.include } },
    });
  }
}
