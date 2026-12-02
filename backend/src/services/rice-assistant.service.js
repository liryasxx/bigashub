import { AppError } from "../middleware/errors.js";
import { PricingService } from "./pricing.service.js";
import { riceAssistantSelection } from "../validators/ai.schemas.js";

export class RiceAssistantService {
  constructor(repo, provider) {
    Object.assign(this, { repo, provider });
  }

  async priced(packs, budgetCentavos) {
    const pricing = new PricingService(
      this.repo.snapshot(packs),
    );

    const options = [];

    for (const pack of packs) {
      let quote;

      try {
        quote = await pricing.quote({
          items: [
            {
              packOptionId: pack.id,
              quantity: 1,
            },
          ],
        });
      } catch (error) {
        if (
          [
            "OUT_OF_STOCK",
            "PRODUCT_UNAVAILABLE",
            "INVALID_FORMAT",
          ].includes(error.code)
        ) {
          continue;
        }

        throw error;
      }

      const item = quote.items[0];
      const product = pack.products;

      if (item.lineTotalCentavos > budgetCentavos) {
        continue;
      }

      options.push({
        packOptionId: pack.id,
        productId: product.id,
        name: product.name,
        categoryName: product.categories.name,
        description: product.description.slice(0, 400),
        formatLabel: pack.label,
        weightGrams: pack.weight_grams,
        priceCentavos: item.lineTotalCentavos,
        imageUrl: product.image_url,
      });
    }

    return options.sort(
      (a, b) =>
        a.priceCentavos - b.priceCentavos ||
        a.packOptionId.localeCompare(b.packOptionId),
    );
  }

  async recommend(input, signal, report = () => {}) {
    if (!this.provider) {
      throw new AppError(
        503,
        "AI_NOT_CONFIGURED",
        "The rice assistant is not configured yet.",
      );
    }

    signal?.throwIfAborted();
    report("catalog");

    const packs = await this.repo.options(
      input.weightGrams,
    );

    signal?.throwIfAborted();
    report("pricing");

    const options = await this.priced(
      packs,
      input.budgetCentavos,
    );

    signal?.throwIfAborted();

    if (!options.length) {
      return {
        source: "catalog",
        model: null,
        checkedAt: new Date().toISOString(),
        recommendations: [],
        matches: [],
        totalMatches: 0,
        message:
          "No available packs were found for that size and rice budget. Try another size or budget.",
      };
    }

    report("gemini");

    const selection = await this.provider.select(
      input,
      options,
      signal,
    );

    signal?.throwIfAborted();

    const parsed = riceAssistantSelection.safeParse(
      selection,
    );

    const allowed = new Set(
      options.map((option) => option.packOptionId),
    );

    if (
      !parsed.success ||
      parsed.data.packOptionIds.some(
        (id) => !allowed.has(id),
      )
    ) {
      throw new AppError(
        502,
        "AI_INVALID_RESPONSE",
        "The AI returned an invalid selection. Please try again.",
      );
    }

    const ids = parsed.data.packOptionIds;

    report("recheck");

    const latest = await this.repo.options(
      input.weightGrams,
    );

    signal?.throwIfAborted();

    const current = await this.priced(
      latest,
      input.budgetCentavos,
    );

    signal?.throwIfAborted();

    const matches = current.map(
      ({ description, ...option }) => ({
        ...option,
        productUrl: "/rice/" + option.productId,
      }),
    );

    const byId = new Map(
      matches.map((option) => [
        option.packOptionId,
        option,
      ]),
    );

    const recommendations = ids
      .filter((id) => byId.has(id))
      .map((id) => byId.get(id));

    return {
      source: "gemini",
      model: this.provider.model,
      checkedAt: new Date().toISOString(),
      recommendations,
      matches,
      totalMatches: matches.length,

      message: !matches.length
        ? "No available packs fit that size and rice budget after the latest stock and price check. Try another size or budget."
        : recommendations.length
          ? "All matching packs are listed by price. Gemini's preference picks are marked separately."
          : "These packs match your size and budget. Gemini did not return a currently available preference pick.",
    };
  }
}