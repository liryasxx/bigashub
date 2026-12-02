import { Router } from "express";
import { z } from "zod";

import {
  requireUser,
  requireAdmin,
  validate,
} from "../middleware/security.js";

import { id } from "../validators/schemas.js";

import {
  couponQuery,
  couponInput,
  couponUpdate,
} from "../validators/admin-coupon.schemas.js";

export function adminCouponRoutes(c) {
  const router = Router();
  const params = validate(z.object({ id }), "params");

  router.use(requireUser, requireAdmin);

  router.get("/", validate(couponQuery, "query"), c.list);
  router.get("/:id", params, c.detail);
  router.post("/", validate(couponInput), c.create);
  router.put("/:id", params, validate(couponUpdate), c.update);

  router.delete(
    "/:id",
    params,
    validate(
      z.object({
        expectedRevision: z.string().regex(/^[a-f0-9]{64}$/),
      }).strict(),
    ),
    c.remove,
  );

  return router;
}