import { ok } from "../middleware/errors.js";

export function adminWebhookControllers(events) {
  return {
    list: async (req, res) => {
      const result = await events.list(
        req.session.user.id,
        req.validated.query,
      );

      ok(res, result.data, result.meta);
    },
  };
}