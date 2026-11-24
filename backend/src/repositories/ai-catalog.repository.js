import { CatalogRepository } from "./catalog.repository.js";

export class AiCatalogRepository extends CatalogRepository {
  options(weightGrams, ids) {
    return this.db.pack_options.findMany({
      where: {
        active: true,
        weight_grams: weightGrams,

        ...(ids ? { id: { in: ids } } : {}),

        products: {
          active: true,
          categories: { active: true },
        },
      },

      include: {
        products: { include: this.include },
      },

      orderBy: { id: "asc" },
    });
  }

  snapshot(packs) {
    const rows = new Map(
      packs.map((pack) => [pack.id, pack]),
    );

    return {
      packs: async (ids) =>
        ids.map((id) => rows.get(id)).filter(Boolean),
    };
  }
}