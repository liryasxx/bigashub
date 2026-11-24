import { AppError } from "../middleware/errors.js";
export const productDto = (p) => ({
  id: p.id,
  categoryId: p.category_id,
  categoryName: p.categories.name,
  sku: p.sku,
  slug: p.slug,
  name: p.name,
  description: p.description,
  imageUrl: p.image_url,
  basePriceCentavosPerKg: p.base_price_centavos_per_kg,
  availableGrams:
    Number(p.inventory?.on_hand_grams ?? 0) -
    Number(p.inventory?.reserved_grams ?? 0),
  active: p.active,
  version: p.version,
  createdAt: p.created_at,
  packOptions: p.pack_options.map((k) => ({
    id: k.id,
    productId: k.product_id,
    label: k.label,
    weightGrams: k.weight_grams,
    active: k.active,
  })),
  priceTiers: p.price_tiers.map((t) => ({
    id: t.id,
    productId: t.product_id,
    minWeightGrams: t.min_weight_grams,
    discountBps: t.discount_bps,
    active: t.active,
  })),
});
export class CatalogService {
  constructor(repo) {
    this.repo = repo;
  }
  async list(q) {
    if (q.minPriceCentavosPerKg > q.maxPriceCentavosPerKg)
      throw new AppError(
        422,
        "INVALID_PRICE_RANGE",
        "Minimum price cannot exceed maximum price.",
      );
    const { rows, total } = await this.repo.list(q);
    return {
      data: rows.map(productDto),
      meta: { total, page: q.page, limit: q.limit },
    };
  }
  async detail(id) {
    const p = await this.repo.detail(id);
    if (!p)
      throw new AppError(404, "NOT_FOUND", "This rice product is unavailable.");
    return productDto(p);
  }
}
