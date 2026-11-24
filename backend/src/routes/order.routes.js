import { Router } from "express";
import { z } from "zod";

import {
  requireUser,
  validate,
} from "../middleware/security.js";

import { id, paging } from "../validators/schemas.js";

import {
  previewInput,
  checkoutInput,
  idempotencyHeaders,
  cancelInput,
} from "../validators/order.schemas.js";

export function orderRoutes(controllers) {
  const router = Router();

  const validateParams = validate(
    z.object({ id }),
    "params",
  );

  router.post(
    "/checkout/preview",
    requireUser,
    validate(previewInput),
    controllers.preview,
  );

  router.post(
    "/checkout",
    requireUser,
    validate(checkoutInput),
    validate(idempotencyHeaders, "headers"),
    controllers.place,
  );

  router.get(
    "/orders",
    requireUser,
    validate(paging, "query"),
    controllers.list,
  );

  router.get(
    "/orders/:id",
    requireUser,
    validateParams,
    controllers.detail,
  );

  router.post(
    "/orders/:id/cancel",
    requireUser,
    validateParams,
    validate(cancelInput),
    controllers.cancel,
  );

  return router;
}