import { Router } from "express";
import { z } from "zod";
import {
  csrfToken,
  requireUser,
  requireAdmin,
  validate,
} from "../middleware/security.js";
import * as schema from "../validators/schemas.js";
export function apiRoutes(c, { authLimiter, quoteController }) {
  const r = Router(),
    params = validate(z.object({ id: schema.id }), "params");
  r.get("/auth/csrf", csrfToken);
  r.post("/auth/register", authLimiter, validate(schema.register), c.register);
  r.post("/auth/login", authLimiter, validate(schema.login), c.login);
  r.get("/auth/me", requireUser, c.me);
  r.post("/auth/logout", requireUser, c.logout);
  r.get("/categories", validate(schema.paging, "query"), c.categories);
  r.get("/products", validate(schema.catalogQuery, "query"), c.products);
  r.get("/products/:id", params, c.detail);
  r.post("/quotes", validate(schema.quote), quoteController);
  r.get("/cart", requireUser, c.cart);
  r.post("/cart/items", requireUser, validate(schema.line), c.add);
  r.patch(
    "/cart/items/:id",
    requireUser,
    params,
    validate(schema.quantity),
    c.quantity,
  );
  r.delete("/cart/items/:id", requireUser, params, c.remove);
  r.get(
    "/admin/inventory",
    requireUser,
    requireAdmin,
    validate(schema.paging, "query"),
    c.inventory,
  );
  r.post(
    "/admin/stock-adjustments",
    requireUser,
    requireAdmin,
    validate(schema.stock),
    c.adjust,
  );
  return r;
}
