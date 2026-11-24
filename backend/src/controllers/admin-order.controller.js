import { ok } from "../middleware/errors.js";

export function adminOrderControllers(orders) {
  return {
    list: async (req, res) => {
      const result = await orders.list(
        req.session.user.id,
        req.validated.query,
      );

      ok(res, result.data, result.meta);
    },

    detail: async (req, res) =>
      ok(
        res,
        await orders.detail(
          req.session.user.id,
          req.validated.params.id,
        ),
      ),

    update: async (req, res) =>
      ok(
        res,
        await orders.update(
          req.session.user.id,
          req.validated.params.id,
          req.validated.body,
        ),
      ),
  };
}