import { ok } from "../middleware/errors.js";

export function adminActivityControllers(activity) {
  return {
    list: async (req, res) => {
      const result = await activity.list(
        req.session.user.id,
        req.validated.query,
      );

      ok(res, result.data, result.meta);
    },
  };
}