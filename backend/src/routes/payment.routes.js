import { Router } from "express";
import { z } from "zod";
import { requireUser, validate } from "../middleware/security.js";
import { id } from "../validators/schemas.js";
import { idempotencyHeaders } from "../validators/order.schemas.js";

export function paymentRoutes(c, startLimiter, syncLimiter) {
  const router = Router();
  const params = validate(z.object({ id }), "params");
  const empty = validate(z.object({}).strict());

  router.get(
    "/orders/:id/payment",
    requireUser,
    params,
    c.info
  );

  router.post(
    "/orders/:id/payment",
    requireUser,
    params,
    startLimiter,
    empty,
    validate(idempotencyHeaders, "headers"),
    c.start
  );

  router.post(
    "/orders/:id/payment/sync",
    requireUser,
    params,
    syncLimiter,
    empty,
    c.sync
  );

  return router;
}