import { randomUUID } from "node:crypto";
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}
export const ok = (res, data, meta, status = 200) =>
  res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
export function requestId(req, res, next) {
  req.requestId = randomUUID();
  res.set("X-Request-Id", req.requestId);
  next();
}
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === "P2002")
    error = new AppError(409, "ALREADY_EXISTS", "That record already exists.");
  if (error.type === "entity.parse.failed")
    error = new AppError(400, "MALFORMED_REQUEST", "Please send valid JSON.");
  if (error.type === "entity.too.large")
    error = new AppError(413, "REQUEST_TOO_LARGE", "The request is too large.");
    if (!error.status) {
    console.error(
      `[${req.requestId}] ${req.method} ${req.path} ${error.code || error.name}`,
    );

    const frames =
      typeof error.stack === "string"
        ? error.stack
            .split("\n")
            .slice(1)
            .filter((line) =>
              line.trimStart().startsWith("at "),
            )
            .slice(0, 6)
            .join("\n")
        : "";

    if (frames) console.error(frames);
  }
  res
    .status(error.status || 500)
    .json({
      success: false,
      error: {
        code: error.code || "INTERNAL_ERROR",
        message: error.status
          ? error.message
          : "Something went wrong. Please try again.",
        ...(error.details ? { details: error.details } : {}),
      },
      requestId: req.requestId,
    });
}
