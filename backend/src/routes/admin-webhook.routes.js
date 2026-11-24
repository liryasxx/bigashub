import { Router } from "express";
import { z } from "zod";

import {
  requireUser,
  requireAdmin,
  validate,
} from "../middleware/security.js";

import { paging } from "../validators/schemas.js";

export function adminWebhookRoutes(c) {
  const router = Router();

  const query = paging
    .extend({
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10),

      state: z
        .enum([
          "received",
          "processing",
          "processed",
          "retry",
          "review",
          "ignored",
        ])
        .optional(),
    })
    .strict();

  router.use(requireUser, requireAdmin);

  router.get(
    "/",
    validate(query, "query"),
    c.list,
  );

  return router;
}