import { ok } from "../middleware/errors.js";

export function notificationControllers(notifications) {
  return {
    list: async (req, res) => {
      const result = await notifications.list(
        req.session.user.id,
        req.validated.query,
      );

      ok(res, result.data, result.meta);
    },

    read: async (req, res) =>
      ok(
        res,
        await notifications.read(
          req.session.user.id,
          req.validated.params.id,
        ),
      ),

    readAll: async (req, res) =>
      ok(
        res,
        await notifications.readAll(
          req.session.user.id,
        ),
      ),
  };
}