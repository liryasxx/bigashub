import { ok } from "../middleware/errors.js";

export function adminCouponControllers(coupons) {
  return {
    remove: async (req, res) => {
      await coupons.remove(
        req.session.user.id,
        req.validated.params.id,
        req.validated.body.expectedRevision,
      );

      res.status(204).end();
    },
    list: async (req, res) => {
      const result = await coupons.list(
        req.session.user.id,
        req.validated.query,
      );

      ok(res, result.data, result.meta);
    },

    detail: async (req, res) =>
      ok(res, await coupons.detail(
        req.session.user.id,
        req.validated.params.id,
      )),

    create: async (req, res) =>
      ok(
        res,
        await coupons.save(
          req.session.user.id,
          req.validated.body,
        ),
        undefined,
        201,
      ),

    update: async (req, res) =>
      ok(res, await coupons.save(
        req.session.user.id,
        req.validated.body,
        req.validated.params.id,
      )),
  };
}