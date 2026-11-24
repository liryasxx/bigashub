import { z } from "zod";
import { paging } from "./schemas.js";

export const adminOrderQuery = paging
  .extend({
    status: z
      .enum([
        "pending_payment",
        "paid",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "expired",
        "payment_review",
      ])
      .optional(),
    search: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const fulfillmentInput = z
  .object({
    expectedStatus: z.enum(["paid", "processing", "shipped"]),
    nextStatus: z.enum(["processing", "shipped", "delivered"]),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();