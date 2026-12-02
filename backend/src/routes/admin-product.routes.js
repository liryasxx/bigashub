import { Router } from "express";
import { z } from "zod";

import {
  requireUser,
  requireAdmin,
  validate,
} from "../middleware/security.js";

import { id } from "../validators/schemas.js";

import {
  productQuery,
  productInput,
  productUpdate,
} from "../validators/admin-product.schemas.js";

export function adminProductRoutes(c) {
  const router = Router();
  const params = validate(z.object({ id }), "params");

  router.use(requireUser, requireAdmin);

  router.get("/categories", c.categories);
  router.get("/", validate(productQuery, "query"), c.list);
  router.get("/:id", params, c.detail);
  router.post("/", validate(productInput), c.create);
  router.put("/:id", params, validate(productUpdate), c.update);

  router.delete(
    "/:id",
    params,
    validate(
      z.object({
        expectedVersion: z.number().int().min(1).max(2147483646),
      }).strict(),
    ),
    c.remove,
  );

  return router;
}