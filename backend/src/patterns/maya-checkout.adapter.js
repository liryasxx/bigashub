import { Agent } from "undici";

const mayaDispatcher = new Agent({
  connect: {
    family: 4,
    autoSelectFamily: false,
    timeout: 10000,
  },
});

const API_ORIGIN = "https://pg-sandbox.paymaya.com";

const CHECKOUT_ORIGINS = new Set([
  "https://payments-web-sandbox.paymaya.com",
  "https://payments-web-sandbox.maya.ph",
]);

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class MayaSandboxError extends Error {
  constructor(code, message, httpStatus = null) {
    super(message);
    this.name = "MayaSandboxError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export class MayaCheckoutAdapter {
  #publicKey;
  #secretKey;
  #fetch;

  constructor({
    publicKey,
    secretKey,
    fetchImpl = globalThis.fetch,
  }) {
    if (
      !/^pk-[A-Za-z0-9_-]+$/.test(publicKey?.trim() ?? "") ||
      !/^sk-[A-Za-z0-9_-]+$/.test(secretKey?.trim() ?? "")
    ) {
      throw new MayaSandboxError(
        "MAYA_KEYS_MISSING",
        "Set MAYA_PUBLIC_KEY and MAYA_SECRET_KEY in backend/.env.",
      );
    }

    this.#publicKey = publicKey.trim();
    this.#secretKey = secretKey.trim();
    this.#fetch = fetchImpl;
  }

  async #request(method, path, key, body) {
    const operation = path.startsWith("/checkout/")
      ? "create_checkout"
      : path.includes("/payment-rrns/")
        ? "reference_lookup"
        : path.endsWith("/cancel")
          ? "cancel_payment"
          : "get_payment";

    let response;

    try {
      response = await this.#fetch(`${API_ORIGIN}${path}`, {
        method,
        redirect: "error",
        dispatcher: mayaDispatcher,
        signal: AbortSignal.timeout(15000),

        headers: {
          Accept: "application/json",
          Authorization:
            `Basic ${Buffer.from(`${key}:`).toString("base64")}`,
          ...(body
            ? { "Content-Type": "application/json" }
            : {}),
        },

        ...(body ? { body: JSON.stringify(body) } : {}),
      });

      if (!response.ok) {
        if (
          !(
            operation === "reference_lookup" &&
            response.status === 404
          )
        ) {
          console.warn("[Maya]", JSON.stringify({
            operation,
            phase: "http",
            httpStatus: response.status,
          }));
        }

        throw new MayaSandboxError(
          "MAYA_HTTP_ERROR",
          "Maya rejected the request. Check the HTTP status and sandbox keys.",
          response.status,
        );
      }

      const data = await response.json();

      if (!data || typeof data !== "object") {
        throw new MayaSandboxError(
          "MAYA_INVALID_RESPONSE",
          "Unexpected Maya response.",
        );
      }

      return data;
    } catch (error) {
      if (error instanceof MayaSandboxError) {
        if (error.code !== "MAYA_HTTP_ERROR") {
          console.warn("[Maya]", JSON.stringify({
            operation,
            phase: "response",
            code: error.code,
            httpStatus: response?.status,
          }));
        }

        throw error;
      }

      const cause =
        error.cause?.code ||
        error.code ||
        (
          Array.isArray(error.cause?.errors)
            ? error.cause.errors[0]?.code
            : undefined
        );

      console.warn("[Maya]", JSON.stringify({
        operation,
        phase: response ? "response" : "transport",

        errorName: [
          "TypeError",
          "SyntaxError",
          "AbortError",
          "TimeoutError",
          "Error",
        ].includes(error.name)
          ? error.name
          : "Error",

        cause:
          typeof cause === "string" &&
          /^[A-Z][A-Z0-9_]{1,79}$/.test(cause)
            ? cause
            : "UNKNOWN",

        httpStatus: response?.status,
      }));

      throw new MayaSandboxError(
        "MAYA_CONNECTION_ERROR",
        "Maya could not be reached or read. A checkout may still have been created; do not retry automatically.",
      );
    }
  }

  async createCheckout({
    amountCentavos,
    reference,
    redirectUrl,
  }) {
    if (
      !Number.isSafeInteger(amountCentavos) ||
      amountCentavos < 1 ||
      amountCentavos > 2147483647 ||
      !UUID.test(reference ?? "")
    ) {
      throw new MayaSandboxError(
        "MAYA_INVALID_INPUT",
        "Use positive integer centavos and a UUID reference.",
      );
    }

    const data = await this.#request(
      "POST",
      "/checkout/v1/checkouts",
      this.#publicKey,
      {
        totalAmount: {
          value: (amountCentavos / 100).toFixed(2),
          currency: "PHP",
        },

        requestReferenceNumber: reference,
        ...(redirectUrl ? { redirectUrl } : {}),
      },
    );

    let url;

    try {
      url = new URL(data.redirectUrl);
    } catch {
      // Validated below.
    }

    if (
      !UUID.test(data.checkoutId ?? "") ||
      !url ||
      !CHECKOUT_ORIGINS.has(url.origin) ||
      url.username ||
      url.password
    ) {
      throw new MayaSandboxError(
        "MAYA_INVALID_RESPONSE",
        [
          `CHECKOUT_ID_TYPE: ${typeof data.checkoutId}`,
          `CHECKOUT_ID_VALID: ${UUID.test(data.checkoutId ?? "")}`,
          `REDIRECT_URL_TYPE: ${typeof data.redirectUrl}`,
          `REDIRECT_ORIGIN: ${url?.origin ?? "(missing or invalid)"}`,
          `RESPONSE_FIELDS: ${Object.keys(data).slice(0, 12).join(", ")}`,
        ].join("\n"),
      );
    }

    return {
      checkoutId: data.checkoutId,
      redirectUrl: url.href,
    };
  }

  async getPayment(checkoutId) {
    if (!UUID.test(checkoutId ?? "")) {
      throw new MayaSandboxError(
        "MAYA_INVALID_INPUT",
        "Use the checkout UUID printed by the test.",
      );
    }

    const data = await this.#request(
      "GET",
      `/payments/v1/payments/${encodeURIComponent(checkoutId)}`,
      this.#secretKey,
    );

    return this.#payment(data, checkoutId);
  }

  #payment(data, expectedId) {
    const status = data?.paymentStatus ?? data?.status;

    if (
      !UUID.test(data?.id ?? "") ||
      (
        expectedId &&
        data.id.toLowerCase() !== expectedId.toLowerCase()
      ) ||
      typeof status !== "string" ||
      !status.length
    ) {
      throw new MayaSandboxError(
        "MAYA_INVALID_RESPONSE",
        "Unexpected payment ID or status.",
      );
    }

    return {
      id: data.id,
      status,
      reference: data.requestReferenceNumber ?? null,
      amount: data.totalAmount?.value ?? data.amount ?? null,
      currency:
        data.totalAmount?.currency ?? data.currency ?? null,
      isPaid: data.isPaid === true,
    };
  }

  async getByReference(reference) {
    if (!UUID.test(reference ?? "")) {
      throw new MayaSandboxError(
        "MAYA_INVALID_INPUT",
        "Invalid payment reference.",
      );
    }

    let data;

    try {
      data = await this.#request(
        "GET",
        `/payments/v1/payment-rrns/${encodeURIComponent(reference)}`,
        this.#secretKey,
      );
    } catch (error) {
      if (error.httpStatus === 404) return [];
      throw error;
    }

    if (!Array.isArray(data)) {
      throw new MayaSandboxError(
        "MAYA_INVALID_RESPONSE",
        "Expected a payment list.",
      );
    }

    return data.map((item) => this.#payment(item));
  }

  async cancelPayment(checkoutId) {
    if (!UUID.test(checkoutId ?? "")) {
      throw new MayaSandboxError(
        "MAYA_INVALID_INPUT",
        "Invalid checkout ID.",
      );
    }

    await this.#request(
      "POST",
      `/payments/v1/payments/${encodeURIComponent(checkoutId)}/cancel`,
      this.#secretKey,
    );
  }
}