import { ok } from "../middleware/errors.js";

export function adminDashboardControllers(dashboard) {
  return {
    overview: async (req, res) =>
      ok(
        res,
        await dashboard.overview(
          req.session.user.id,
          req.validated.query,
        ),
      ),
  };
}