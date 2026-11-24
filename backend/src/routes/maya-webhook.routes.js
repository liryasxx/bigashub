import { Router, json } from "express";

export function mayaWebhookRoutes(c, limiter) {
  const router = Router();

  router.post(
    "/",
    limiter,
    json({
      limit: "32kb",
      strict: true,
    }),
    c.receive,
  );

  return router;
}