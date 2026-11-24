export async function runRiceSearch(
  send,
  { signal, timeoutMs = 95000 } = {},
) {
  const controller = new AbortController();

  let timer;
  let cancelled;

  const stopped = new Promise((resolve, reject) => {
    cancelled = () => {
      const error =
        signal.reason ||
        new DOMException("Search cancelled", "AbortError");

      controller.abort(error);
      reject(error);
    };

    timer = setTimeout(() => {
      const error = Object.assign(
        new Error(
          "The rice search took too long. Please try again.",
        ),
        {
          name: "TimeoutError",
          code: "AI_CLIENT_TIMEOUT",
        },
      );

      controller.abort(error);
      reject(error);
    }, timeoutMs);

    if (signal?.aborted) {
      cancelled();
    } else {
      signal?.addEventListener("abort", cancelled, {
        once: true,
      });
    }
  });

  try {
    return await Promise.race([
      stopped,

      Promise.resolve().then(() => {
        controller.signal.throwIfAborted();
        return send(controller.signal);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancelled);
  }
}