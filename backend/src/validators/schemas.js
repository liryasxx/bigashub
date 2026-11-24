import { z } from "zod";
export const id = z.string().uuid();
export const paging = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const catalogQuery = paging
  .extend({
    search: z.string().max(120).optional(),
    categoryId: id.optional(),
    minPriceCentavosPerKg: z.coerce.number().int().min(0).optional(),
    maxPriceCentavosPerKg: z.coerce.number().int().min(0).optional(),
    sort: z.enum(["price_asc", "price_desc", "newest"]).default("newest"),
    inStock: z.enum(["true", "false"]).optional(),
  })
  .strict();
const email = z
  .email()
  .max(254)
  .transform((s) => s.trim().toLowerCase());
export const register = z
  .object({
    email,
    displayName: z.string().trim().min(2).max(100),
    password: z.string().min(12).max(128),
  })
  .strict();
export const login = z
  .object({ email, password: z.string().min(1).max(128) })
  .strict();
export const quantity = z
  .object({ quantity: z.number().int().min(1).max(1000) })
  .strict();
export const line = quantity.extend({ packOptionId: id });
export const quote = z
  .object({
    items: z.array(line).min(1).max(40),
    couponCode: z.string().trim().min(1).max(40).optional(),
  })
  .strict();
export const stock = z
  .object({
    productId: id,
    deltaGrams: z
      .number()
      .int()
      .min(-1000000000)
      .max(1000000000)
      .refine(
        (n) => n !== 0 && n % 1000 === 0,
        "Use a non-zero whole-kilogram adjustment.",
      ),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();
