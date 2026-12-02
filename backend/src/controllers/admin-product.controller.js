import { ok } from "../middleware/errors.js";

export function adminProductControllers(products) {
  return {
    remove: async (req, res) => {
      await products.remove(
        req.session.user.id,
        req.validated.params.id,
        req.validated.body.expectedVersion,
      );

      res.status(204).end();
    },
    categories: async (req, res) => {
      const result = await products.categories(
        req.session.user.id,
      );

      ok(res, result.data, result.meta);
    },

    list: async (req, res) => {
      const result = await products.list(
        req.session.user.id,
        req.validated.query,
      );

      ok(res, result.data, result.meta);
    },

    detail: async (req, res) =>
      ok(res, await products.detail(
        req.session.user.id,
        req.validated.params.id,
      )),

    create: async (req, res) =>
      ok(
        res,
        await products.save(
          req.session.user.id,
          req.validated.body,
        ),
        undefined,
        201,
      ),

    update: async (req, res) =>
      ok(res, await products.save(
        req.session.user.id,
        req.validated.body,
        req.validated.params.id,
      )),
  };
}