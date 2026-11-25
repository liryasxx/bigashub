import { Router } from "express";
import { z } from "zod";

import {
  requireUser,
  validate,
} from "../middleware/security.js";

import {
  id,
  paging,
} from "../validators/schemas.js";

export function notificationRoutes(c) {
  const router = Router();

  const query = paging
    .extend({
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(20)
        .default(10),
    })
    .strict();

  const empty = validate(
    z.object({}).strict().default({}),
  );

  router.use(requireUser);

  router.get(
    "/",
    validate(query, "query"),
    c.list,
  );

  router.patch(
    "/read-all",
    empty,
    c.readAll,
  );

  router.patch(
    "/:id/read",
    validate(z.object({ id }), "params"),
    empty,
    c.read,
  );

  return router;
}