export class CartRepository {
  constructor(db) {
    this.db = db;
  }
  async get(userId, db = this.db) {
    return db.carts.upsert({
      where: { user_id: userId },
      create: { user_id: userId },
      update: {},
      include: {
        cart_items: {
          include: {
            pack_options: true,
            products: { include: { inventory: true, categories: true } },
          },
          orderBy: { id: "asc" },
        },
      },
    });
  }
}
