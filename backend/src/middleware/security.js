import { timingSafeEqual, randomBytes } from "node:crypto";
import { AppError, ok } from "./errors.js";
export const requireUser = (req, res, next) =>
  req.session.user
    ? next()
    : next(new AppError(401, "UNAUTHENTICATED", "Please sign in to continue."));
export const requireAdmin = (req, res, next) =>
  req.session.user?.role === "admin"
    ? next()
    : next(new AppError(403, "FORBIDDEN", "Administrator access is required."));
export function csrfToken(req, res) {
  req.session.csrf ??= randomBytes(32).toString("hex");
  res.set("Cache-Control", "no-store");
  ok(res, { csrfToken: req.session.csrf });
}
export function csrfGuard(origin) {
  return (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const source = req.get("origin");
    if (source && source !== origin)
      return next(
        new AppError(403, "ORIGIN_DENIED", "This origin is not allowed."),
      );
    const expected = req.session.csrf || "",
      provided = req.get("X-CSRF-Token") || "";
    if (
      !expected ||
      Buffer.byteLength(provided) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
    )
      return next(
        new AppError(403, "CSRF_INVALID", "Refresh the page and try again."),
      );
    next();
  };
}
export const validate =
  (schema, source = "body") =>
  (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success)
      return next(
        new AppError(
          422,
          "VALIDATION_FAILED",
          "Please check the highlighted information.",
          parsed.error.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
        ),
      );
    req.validated ??= {};
    req.validated[source] = parsed.data;
    next();
  };
