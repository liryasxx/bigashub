import { Router } from "express";
import { z } from "zod";
import {
  requireUser,
  requireAdmin,
  validate,
} from "../middleware/security.js";

export function adminDashboardRoutes(c) {
  const router = Router();

  const query = z
    .object({
      period: z
        .enum(["today", "week", "month"])
        .default("month"),
    })
    .strict();

  router.use(requireUser, requireAdmin);

  router.get(
    "/",
    validate(query, "query"),
    c.overview,
  );

  return router;
}
