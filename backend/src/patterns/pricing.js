export class PricingRule {
  constructor() {
    if (new.target === PricingRule) throw new Error("PricingRule is abstract.");
  }
  matches() {
    throw new Error("Implement matches(context).");
  }
  calculate() {
    throw new Error("Implement calculate(context).");
  }
}
export class BulkPricingRule extends PricingRule {
  matches(c) {
    return c.tiers.some((t) => t.min_weight_grams <= c.grams);
  }
  calculate(c) {
    const tier = c.tiers.filter((t) => t.min_weight_grams <= c.grams).at(-1);
    return {
      discount: Math.floor((c.base * tier.discount_bps) / 10000),
      bps: tier.discount_bps,
    };
  }
}
export class RetailPricingRule extends PricingRule {
  matches() {
    return true;
  }
  calculate() {
    return { discount: 0, bps: 0 };
  }
}
