let csrfToken;
let csrfPromise;

async function token() {
  if (csrfToken) return csrfToken;

  csrfPromise ??= fetch("/api/v1/auth/csrf", {
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error("Could not connect. Please try again.");
      }

      return (await response.json()).data.csrfToken;
    })
    .finally(() => {
      csrfPromise = null;
    });

  csrfToken = await csrfPromise;
  return csrfToken;
}

export function resetToken() {
  csrfToken = undefined;
}

export async function api(
  path,
  {
    method = "GET",
    body,
    signal,
    retry = true,
    headers: extraHeaders = {},
  } = {},
) {
  const headers = {
    Accept: "application/json",
    ...extraHeaders,
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (method !== "GET") {
    headers["X-CSRF-Token"] = await token();
  }

  let response;

  try {
    response = await fetch("/api/v1" + path, {
      method,
      headers,
      credentials: "same-origin",
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;

    throw new Error(
      "You appear to be offline. Reconnect to continue.",
    );
  }

  if (response.status === 204) return undefined;

  const result = await response.json();

  if (!response.ok) {
    if (result.error?.code === "UNAUTHENTICATED") {
      window.dispatchEvent(
        new Event("bigashub:session-expired"),
      );
    }

    if (result.error?.code === "CSRF_INVALID" && retry) {
      resetToken();

      return api(path, {
        method,
        body,
        signal,
        retry: false,
        headers: extraHeaders,
      });
    }

    const error = new Error(
      result.error?.message || "Please try again.",
    );

    Object.assign(error, {
      code: result.error?.code,
      status: response.status,
      details: result.error?.details,
    });

    throw error;
  }

  return result;
}

export const money = (value) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(value / 100);

export const kg = (grams) =>
  new Intl.NumberFormat("en-PH", {
    maximumFractionDigits: 2,
  }).format(grams / 1000) + " kg";