import { ok } from "../middleware/errors.js";

export function paymentControllers(payments) {
  return {
    info: async (req, res) =>
      ok(
        res,
        await payments.info(
          req.session.user.id,
          req.validated.params.id
        )
      ),

    start: async (req, res) =>
      ok(
        res,
        await payments.start(
          req.session.user.id,
          req.validated.params.id,
          req.validated.headers["idempotency-key"]
        )
      ),

    sync: async (req, res) =>
      ok(
        res,
        await payments.sync(
          req.session.user.id,
          req.validated.params.id
        )
      ),
  };
}