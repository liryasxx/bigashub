import { ok } from "../middleware/errors.js";
const rotate = (req) =>
  new Promise((resolve, reject) =>
    req.session.regenerate((e) => (e ? reject(e) : resolve())),
  );
const save = (req) =>
  new Promise((resolve, reject) =>
    req.session.save((e) => (e ? reject(e) : resolve())),
  );
export function controllers({ auth, catalog, catalogRepo, cart, inventory, activity = null }) {
  return {
    register: async (req, res) => {
      const user = await auth.register(req.validated.body);
      await rotate(req);
      req.session.user = user;
      await save(req);
      ok(res, { user }, undefined, 201);
    },
    login: async (req, res) => {
const user = await auth.login(req.validated.body);
await rotate(req);
req.session.user = user;
await save(req);
try { if (user.role === "admin" && activity) await activity.signIn(user.id); }
catch (error) { await new Promise((resolve) => req.session.destroy(() => resolve())); res.clearCookie("bigashub.sid", { path: "/" }); throw error; }
ok(res, { user });
},
    logout: async (req, res) => {
      await new Promise((resolve, reject) =>
        req.session.destroy((e) => (e ? reject(e) : resolve())),
      );
      res.clearCookie("bigashub.sid", { path: "/" }).status(204).end();
    },
    me: (req, res) => ok(res, req.session.user),
    categories: async (req, res) => {
      const all = await catalogRepo.categories(),
        { page, limit } = req.validated.query;
      res.set("Cache-Control", "public, max-age=0, must-revalidate");
      ok(res, all.slice((page - 1) * limit, page * limit), {
        total: all.length,
        page,
        limit,
      });
    },
    products: async (req, res) => {
      const result = await catalog.list(req.validated.query);
      res.set("Cache-Control", "public, max-age=0, must-revalidate");
      ok(res, result.data, result.meta);
    },
    detail: async (req, res) => {
      const result = await catalog.detail(req.validated.params.id);
      res.set("Cache-Control", "public, max-age=0, must-revalidate");
      ok(res, result);
    },
    cart: async (req, res) => ok(res, await cart.read(req.session.user.id)),
    add: async (req, res) =>
      ok(
        res,
        await cart.change(req.session.user.id, req.validated.body),
        undefined,
        201,
      ),
    quantity: async (req, res) =>
      ok(
        res,
        await cart.change(
          req.session.user.id,
          req.validated.body,
          req.validated.params.id,
        ),
      ),
    remove: async (req, res) => {
      await cart.change(req.session.user.id, {}, req.validated.params.id, true);
      res.status(204).end();
    },
    inventory: async (req, res) => {
      const result = await inventory.list(req.validated.query);
      ok(res, result.data, result.meta);
    },
    adjust: async (req, res) =>
      ok(
        res,
        await inventory.adjust(req.validated.body, req.session.user.id),
        undefined,
        201,
      ),
  };
}
