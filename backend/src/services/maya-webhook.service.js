import { AppError } from "../middleware/errors.js";
import { mayaWebhookPayload } from "../validators/maya-webhook.schemas.js";
import { verifyMayaWebhook } from "../utils/maya-webhook-signature.js";
import { paymentCentavos } from "../utils/payment-money.js";

const ACTIVE = ["creating", "pending", "uncertain"];

const EXPECTED = {
  PAYMENT_SUCCESS: "succeeded",
  CAPTURED: "succeeded",
  PAYMENT_FAILED: "failed",
  AUTH_FAILED: "failed",
  PAYMENT_EXPIRED: "expired",
  PAYMENT_CANCELLED: "cancelled",
};

export class MayaWebhookService {
  constructor(repo, payments, verify = verifyMayaWebhook) {
    Object.assign(this, {
      repo,
      payments,
      verify,
    });
  }

  async receive(payload, signature, timestamp) {
    if (this.verify(payload, signature, timestamp) !== true) {
      throw new AppError(
        401,
        "MAYA_WEBHOOK_UNVERIFIED",
        "Invalid Maya webhook signature or timestamp.",
      );
    }

    const parsed = mayaWebhookPayload.safeParse(payload);

    if (!parsed.success) {
      throw new AppError(
        400,
        "MAYA_WEBHOOK_BAD_PAYLOAD",
        "Invalid Maya payment notification.",
      );
    }

    const body = parsed.data;
    const type = body.paymentStatus || body.status;
    const paymentId = body.id.toLowerCase();
    const reference = body.requestReferenceNumber || null;

    const result = await this.repo.save({
      provider: "maya",
      provider_event_key: `${paymentId}:${type}`,
      event_type: type,
      signature_verified_at: new Date(),

      redacted_payload: {
        paymentId,
        reference,
        status: type,
        amountCentavos: paymentCentavos(
          body.totalAmount?.value ?? body.amount,
        ),
        currency:
          typeof (body.totalAmount?.currency ?? body.currency) === "string"
            ? String(
                body.totalAmount?.currency ?? body.currency,
              ).slice(0, 10)
            : null,
      },
    });

    return {
      received: true,
      duplicate: result.duplicate,
    };
  }

  retry(event, code, limit = 10) {
    if (event.attempts >= limit) {
      return this.repo.finish(event, "review", code);
    }

    const delay = Math.min(
      900000,
      5000 * 2 ** Math.min(event.attempts - 1, 8),
    );

    return this.repo.finish(event, "retry", code, delay);
  }

  async process(event) {
    try {
      const payload = event.redacted_payload;

      const candidates = await this.repo.candidates(
        payload.paymentId,
        payload.reference,
      );

      if (!candidates.length) {
        if (event.attempts >= 5) {
          return this.repo.finish(
            event,
            "ignored",
            "UNKNOWN_PAYMENT",
          );
        }

        return this.retry(event, "WAITING_FOR_PAYMENT", 5);
      }

      if (candidates.length !== 1) {
        return this.repo.finish(
          event,
          "review",
          "AMBIGUOUS_PAYMENT",
        );
      }

      const attempt = candidates[0];

      await this.repo.attach(event, attempt.id);

      if (attempt.state === "succeeded") {
        return this.repo.finish(event, "processed");
      }

      if (!this.payments.provider) {
        return this.retry(event, "MAYA_PROVIDER_UNAVAILABLE");
      }

      if (ACTIVE.includes(attempt.state)) {
        await this.payments.reconcile(attempt.id);
      } else {
        const payment = await this.payments.provider.getPayment(
          attempt.checkout_reference || payload.paymentId,
        );

        if (
          ["PAYMENT_SUCCESS", "CAPTURED"].includes(payment.status) &&
          payment.isPaid === true
        ) {
          await this.repo.recordLatePayment(
            attempt.id,
            payment,
            paymentCentavos(payment.amount),
          );
        }
      }

      const current = await this.repo.attempt(attempt.id);

      if (current.state === "mismatch") {
        return this.repo.finish(
          event,
          "review",
          current.error_code || "PAYMENT_REVIEW",
        );
      }

      const expected = EXPECTED[event.event_type];

      if (
        expected &&
        current.state !== expected &&
        current.state !== "succeeded"
      ) {
        return this.retry(event, "WAITING_FOR_PROVIDER_STATUS");
      }

      if (!current.verified_at) {
        return this.retry(event, "WAITING_FOR_VERIFICATION");
      }

      return this.repo.finish(event, "processed");
    } catch {
      return this.retry(event, "MAYA_WEBHOOK_RETRY");
    }
  }

  async processDue() {
    const events = await this.repo.claim();

    await Promise.allSettled(
      events.map((event) => this.process(event)),
    );
  }
}
