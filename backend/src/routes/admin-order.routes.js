import { Router } from "express";
import { z } from "zod";

import {
  requireUser,
  requireAdmin,
  validate,
} from "../middleware/security.js";

import { id } from "../validators/schemas.js";

import {
  adminOrderQuery,
  fulfillmentInput,
} from "../validators/admin-order.schemas.js";

export function adminOrderRoutes(c) {
  const router = Router();
  const params = validate(z.object({ id }), "params");

  router.use(requireUser, requireAdmin);

  router.get(
    "/",
    validate(adminOrderQuery, "query"),
    c.list,
  );

  router.get("/:id", params, c.detail);

  router.patch(
    "/:id/status",
    params,
    validate(fulfillmentInput),
    c.update,
  );

  return router;
}