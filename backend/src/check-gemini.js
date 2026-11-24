import "./config/env.js";

const key = process.env.GEMINI_API_KEY?.trim();
const base = "https://generativelanguage.googleapis.com/v1beta/";

const preferred = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
];

function fail(code, message, details = {}) {
  return Object.assign(new Error(message), {
    diagnostic: true,
    code,
    ...details,
  });
}

async function call(route, options = {}) {
  const response = await fetch(base + route, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    signal: AbortSignal.timeout(90000),
    redirect: "error",
  });

  const body = await response.json().catch((error) => {
  if (
    error.name === "TimeoutError" ||
    error.name === "AbortError"
  ) {
    throw error;
  }

  return null;
});

  if (!response.ok) {
    const messages = {
      400: "Check the API key and Google project configuration.",
      403: "Google denied access. Check API key restrictions and project permissions.",
      404: "The requested Gemini model or API method is unavailable.",
      429: "Google reported a quota or rate limit. Check your project's quota in AI Studio.",
    };

    const providerStatus = body?.error?.status;

    throw fail(
      "GEMINI_HTTP_ERROR",
      messages[response.status] ||
        "Google could not complete the request.",
      {
        httpStatus: response.status,
        providerStatus:
          typeof providerStatus === "string" &&
          /^[A-Z_]{1,80}$/.test(providerStatus)
            ? providerStatus
            : "UNKNOWN",
      },
    );
  }

  if (!body || typeof body !== "object") {
    throw fail(
      "GEMINI_INVALID_RESPONSE",
      "Google returned an unexpected response.",
    );
  }

  return body;
}

try {
  if (!key || /YOUR_|PASTE_/i.test(key)) {
    throw fail(
      "GEMINI_KEY_MISSING",
      "Set your actual GEMINI_API_KEY in backend/.env.",
    );
  }

  console.log("KEY_PRESENT: true");

  const models = [];
  let pageToken;

  for (let page = 0; page < 4; page++) {
    const query = new URLSearchParams({
      pageSize: "1000",
    });

    if (pageToken) {
      query.set("pageToken", pageToken);
    }

    const result = await call("models?" + query);

    if (!Array.isArray(result.models)) {
      throw fail(
        "GEMINI_INVALID_RESPONSE",
        "Google did not return a model list.",
      );
    }

    models.push(
      ...result.models.filter(
        (model) =>
          /^models\/gemini-[A-Za-z0-9._-]+$/.test(
            model.name || "",
          ) &&
          Array.isArray(model.supportedGenerationMethods) &&
          model.supportedGenerationMethods.includes(
            "generateContent",
          ),
      ),
    );

    pageToken = result.nextPageToken;

    if (!pageToken) break;
  }

  if (process.argv[2] === "models") {
    for (const model of models) {
      console.log(
        "MODEL:",
        model.name.replace("models/", ""),
      );
    }
  } else {
    const requested = process.env.GEMINI_MODEL
      ?.trim()
      .replace(/^models\//, "");

    const names = requested ? [requested] : preferred;

    const model = names
      .map((name) =>
        models.find(
          (item) => item.name === "models/" + name,
        ),
      )
      .find(Boolean);

    if (!model) {
      throw fail(
        "GEMINI_MODEL_UNAVAILABLE",
        "Run node backend/src/check-gemini.js models to list text-generation models.",
      );
    }

    const name = model.name.replace("models/", "");

    console.log("MODEL:", name);

    const result = await call(
      model.name + ":generateContent",
      {
        method: "POST",
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: "Reply with exactly: BigasHub AI connection successful.",
                },
              ],
            },
          ],
          generationConfig: {
            maxOutputTokens: 512,
          },
        }),
      },
    );

    const candidate = result.candidates?.[0];

    const text = candidate?.content?.parts
      ?.filter(
        (part) =>
          typeof part.text === "string" &&
          part.thought !== true,
      )
      .map((part) => part.text)
      .join("")
      .trim();

    if (!text) {
      throw fail(
        "GEMINI_EMPTY_RESPONSE",
        "Google returned no answer text. Send this diagnostic result for checking.",
      );
    }

    console.log("GEMINI_TEST_PASSED: true");

    console.log(
      "AI_REPLY:",
      text
        .slice(0, 1000)
        .split(key)
        .join("[REDACTED]"),
    );

    console.log(
      `Save GEMINI_MODEL="${name}" in backend/.env for the next integration step.`,
    );
  }
} catch (error) {
  const timeout =
    error.name === "TimeoutError" ||
    error.code === 23;

  const code = timeout
    ? "GEMINI_TIMEOUT"
    : typeof error.code === "string" &&
        /^[A-Z0-9_]{1,80}$/.test(error.code)
      ? error.code
      : "GEMINI_CONNECTION_ERROR";

  console.log("GEMINI_TEST_FAILED:", code);
  console.log("ERROR_NAME:", error.name || "Unknown");

  if (error.httpStatus) {
    console.log("HTTP_STATUS:", error.httpStatus);
  }

  if (error.providerStatus) {
    console.log("PROVIDER_STATUS:", error.providerStatus);
  }

  const cause = error.cause?.code;

  if (
    typeof cause === "string" &&
    /^[A-Z0-9_]{1,80}$/.test(cause)
  ) {
    console.log("NETWORK_CAUSE:", cause);
  }

  console.log(
    timeout
      ? "The request exceeded the 90-second diagnostic timeout. Gemini generation is still unverified."
      : error.diagnostic === true
        ? error.message
        : "The request failed. Send the diagnostic lines above so we can identify the cause.",
  );

  process.exitCode = 1;
}