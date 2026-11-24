import { z } from "zod";
import { id, paging } from "./schemas.js";

export const productQuery = paging.extend({
  search: z.string().trim().max(120).optional(),
  active: z.enum(["true", "false"]).optional(),
}).strict();

export const productInput = z.object({
  categoryId: id,

  sku: z.string().trim().toUpperCase().min(2).max(40)
    .regex(
      /^[A-Z0-9][A-Z0-9_-]+$/,
      "Use letters, numbers, hyphens or underscores for the SKU.",
    ),

  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(3).max(3000),

  imageUrl: z.string().trim().max(500).refine(
    (value) =>
      value === "" ||
      /^\/images\/rice\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(value),
    "Use a local rice photo path, for example /images/rice/products/rice-001.jpg.",
  ),

  basePriceCentavosPerKg: z.number().int().min(1).max(1000000),
  active: z.boolean(),

  packWeights: z.array(z.union([
    z.literal(1000),
    z.literal(5000),
    z.literal(25000),
    z.literal(50000),
  ])).min(1).max(4).refine(
    (weights) => new Set(weights).size === weights.length,
    "Select each pack size only once.",
  ),
}).strict();

export const productUpdate = productInput.extend({
  expectedVersion: z.number().int().min(1).max(2147483646),
}).strict();