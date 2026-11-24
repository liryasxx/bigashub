import { AppError, ok } from "../middleware/errors.js";

export function aiControllers(
  assistant,
  {
    timeoutMs = 90000,
    log = console.info,
  } = {},
) {
  return {
    recommend: async (req, res) => {
      if (req.aborted || res.destroyed) return;

      const controller = new AbortController();
      const started = Date.now();

      let stage = "starting";
      let clientClosed = false;
      let deadlineExpired = false;
      let timer;
      let rejectStopped;

      const report = (next) => {
        stage = next;

        log(
          `[RiceAI ${req.requestId}] stage=${stage} ` +
          `elapsedMs=${Date.now() - started}`,
        );
      };

      const stopped = new Promise((resolve, reject) => {
        rejectStopped = reject;

        timer = setTimeout(() => {
          deadlineExpired = true;

          const error = new AppError(
            504,
            "AI_TIMEOUT",
            "The rice search took too long. Please try again.",
          );

          reject(error);
          controller.abort(error);
        }, timeoutMs);
      });

      const closed = () => {
        if (!res.writableEnded) {
          clientClosed = true;

          const error = new DOMException(
            "Client disconnected",
            "AbortError",
          );

          rejectStopped(error);
          controller.abort(error);
        }
      };

      res.on("close", closed);

      try {
        const result = await Promise.race([
          stopped,

          Promise.resolve().then(() =>
            assistant.recommend(
              req.validated.body,
              controller.signal,
              report,
            ),
          ),
        ]);

        if (!clientClosed && !res.destroyed) {
          report("complete");
          ok(res, result);
        }
      } catch (error) {
        if (clientClosed || res.destroyed) return;

        const code = deadlineExpired
          ? "AI_TIMEOUT"
          : error.code || "AI_REQUEST_FAILED";

        log(
          `[RiceAI ${req.requestId}] outcome=${code} ` +
          `stage=${stage} elapsedMs=${Date.now() - started}`,
        );

        if (deadlineExpired) {
          throw new AppError(
            504,
            "AI_TIMEOUT",
            "The rice search took too long. Please try again.",
          );
        }

        throw error;
      } finally {
        clearTimeout(timer);
        res.off("close", closed);
      }
    },
  };
}