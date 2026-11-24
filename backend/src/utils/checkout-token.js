import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "../middleware/errors.js";

export function quoteFingerprint(quote) {
  const items = [...quote.items].sort((a, b) =>
    a.packOptionId.localeCompare(b.packOptionId),
  );

  return createHash("sha256")
    .update(JSON.stringify({ items, totals: quote.totals }))
    .digest("hex");
}

export class CheckoutQuoteToken {
  constructor(secret) {
    this.secret = secret;
  }

  signature(body) {
    return createHmac("sha256", this.secret)
      .update("bigasan-checkout:" + body)
      .digest();
  }

  issue(userId, cartVersion, couponCode, quote) {
    const body = Buffer.from(
      JSON.stringify({
        userId,
        cartVersion,
        couponCode: couponCode || null,
        fingerprint: quoteFingerprint(quote),
        expiresAt: quote.expiresAt,
      }),
    ).toString("base64url");

    return body + "." + this.signature(body).toString("base64url");
  }

  verify(token, userId) {
    try {
      const parts = token.split(".");

      if (parts.length !== 2) {
        throw new Error();
      }

      const [body, signature] = parts;
      const expected = this.signature(body);
      const supplied = Buffer.from(signature, "base64url");

      if (
        supplied.length !== expected.length ||
        !timingSafeEqual(supplied, expected)
      ) {
        throw new Error();
      }

      const data = JSON.parse(
        Buffer.from(body, "base64url").toString("utf8"),
      );

      if (
        data.userId !== userId ||
        !Number.isInteger(data.cartVersion) ||
        !/^[a-f0-9]{64}$/.test(data.fingerprint) ||
        !Number.isFinite(Date.parse(data.expiresAt))
      ) {
        throw new Error();
      }

      return data;
    } catch {
      throw new AppError(
        409,
        "QUOTE_INVALID",
        "Review your basket again before placing this order.",
      );
    }
  }

  assertFresh(claims) {
    if (Date.parse(claims.expiresAt) <= Date.now()) {
      throw new AppError(
        409,
        "QUOTE_EXPIRED",
        "Your quote expired. Refresh the order summary and try again.",
      );
    }
  }
}