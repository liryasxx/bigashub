import { z } from "zod";
import { paging } from "./schemas.js";

export const couponQuery = paging.extend({
  search: z.string().trim().max(40).optional(),
  active: z.enum(["true", "false"]).optional(),
}).strict();

const fields = {
  code: z.string().trim().toUpperCase().min(3).max(40)
    .regex(
      /^[A-Z0-9][A-Z0-9_-]+$/,
      "Use letters, numbers, hyphens or underscores for the code.",
    ),

  type: z.enum(["percentage", "fixed"]),
  value: z.number().int().min(1).max(100000000),
  minSpendCentavos: z.number().int().min(0).max(100000000),

  startsAt: z.iso.datetime({ offset: true }),
  expiresAt: z.iso.datetime({ offset: true }),

  totalLimit: z.number().int().min(1).max(1000000),
  perCustomerLimit: z.number().int().min(1).max(1000000),
  active: z.boolean(),
};

function rules(input, ctx) {
  if (input.type === "percentage" && input.value > 10000) {
    ctx.addIssue({
      code: "custom",
      path: ["value"],
      message: "Percentage discounts cannot exceed 100%.",
    });
  }

  if (Date.parse(input.expiresAt) <= Date.parse(input.startsAt)) {
    ctx.addIssue({
      code: "custom",
      path: ["expiresAt"],
      message: "Expiry must be after the start date.",
    });
  }

  if (input.perCustomerLimit > input.totalLimit) {
    ctx.addIssue({
      code: "custom",
      path: ["perCustomerLimit"],
      message: "Per-customer limit cannot exceed the total limit.",
    });
  }
}

export const couponInput = z.object(fields)
  .strict()
  .superRefine(rules);

export const couponUpdate = z.object({
  ...fields,
  expectedRevision: z.string().regex(/^[a-f0-9]{64}$/),
}).strict().superRefine(rules);