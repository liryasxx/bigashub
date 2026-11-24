import { ok } from "../middleware/errors.js";

export function orderControllers({ checkout, orders }) {
  return {
    preview: async (req, res) => {
      const result = await checkout.preview(
        req.session.user.id,
        req.validated.body.couponCode,
      );

      ok(res, result);
    },

    place: async (req, res) => {
      const result = await checkout.place(
        req.session.user.id,
        req.validated.body,
        req.validated.headers["idempotency-key"],
      );

      ok(res, result, undefined, result.replayed ? 200 : 201);
    },

    list: async (req, res) => {
      const result = await orders.list(
        req.session.user.id,
        req.validated.query,
      );

      ok(res, result.data, result.meta);
    },

    detail: async (req, res) => {
      const result = await orders.detail(
        req.session.user.id,
        req.validated.params.id,
      );

      ok(res, result);
    },

    cancel: async (req, res) => {
      const result = await orders.cancel(
        req.session.user.id,
        req.validated.params.id,
        req.validated.body.reason,
      );

      ok(res, result);
    },
  };
}