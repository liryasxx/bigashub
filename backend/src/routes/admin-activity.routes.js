import { Router } from "express";
import { z } from "zod";
import {
  requireUser,
  requireAdmin,
  validate,
} from "../middleware/security.js";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);

    return (
      !value.startsWith("0000") &&
      Number.isFinite(+date) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Choose a valid calendar date.");

export function adminActivityRoutes(c) {
  const router = Router();

  const query = z
    .object({
      page: z.coerce
        .number()
        .int()
        .min(1)
        .max(1000000)
        .default(1),

      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10),

      category: z
        .enum([
          "products",
          "coupons",
          "inventory",
          "orders",
          "account",
        ])
        .optional(),

      search: z.string().trim().min(1).max(80).optional(),
      from: day.optional(),
      to: day.optional(),
    })
    .strict()
    .refine(
      (value) =>
        !value.from ||
        !value.to ||
        value.from <= value.to,
      {
        message:
          "The end date must be on or after the start date.",
        path: ["to"],
      },
    );

  router.use(requireUser, requireAdmin);

  router.get(
    "/",
    validate(query, "query"),
    c.list,
  );

  return router;
}