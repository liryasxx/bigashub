import { ok } from "../middleware/errors.js";

export function mayaWebhookControllers(webhooks) {
  return {
    receive: async (req, res) => {
      res.set("Cache-Control", "no-store");

      const result = await webhooks.receive(
        req.body,
        req.get("X-Maya-Webhook-Signature"),
        req.get("X-Maya-Webhook-Timestamp"),
      );

      ok(res, result);
    },
  };
}