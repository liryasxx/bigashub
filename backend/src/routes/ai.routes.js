import { Router } from "express";

import {
  requireUser,
  validate,
} from "../middleware/security.js";

import { riceAssistantInput } from "../validators/ai.schemas.js";

export function aiRoutes(c, limiter) {
  const router = Router();

  router.post(
    "/recommendations",
    requireUser,
    limiter,
    validate(riceAssistantInput),
    c.recommend,
  );

  return router;
}