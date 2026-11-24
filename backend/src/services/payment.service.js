import { createHash, randomUUID } from "node:crypto";
import { AppError } from "../middleware/errors.js";
import { paymentCentavos } from "../utils/payment-money.js";

function reportMayaFailure(phase, error) {
  console.warn("[Maya]", JSON.stringify({
    phase,

    code:
      typeof error?.code === "string" &&
      /^[A-Z][A-Z0-9_]{1,79}$/.test(error.code)
        ? error.code
        : "UNKNOWN",

    httpStatus: Number.isInteger(error?.httpStatus)
      ? error.httpStatus
      : undefined,
  }));
}

const ACTIVE = ["creating", "pending", "uncertain"];

const TERMINAL = {
  PAYMENT_FAILED: "failed",
  AUTH_FAILED: "failed",
  PAYMENT_CANCELLED: "cancelled",
  PAYMENT_EXPIRED: "expired",
};

const SAFE_ORIGINS = new Set([
  "https://payments-web-sandbox.paymaya.com",
  "https://payments-web-sandbox.maya.ph",
]);

function safeUrl(value) {
  try {
    const url = new URL(value);

    return SAFE_ORIGINS.has(url.origin) && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export class PaymentService {
  constructor(repo, provider, reservations, origin) {
    Object.assign(this, { repo, provider, reservations, origin });
  }

  async info(userId, orderId) {
    const order = await this.repo.owned(orderId, userId);

    if (!order) {
      throw new AppError(404, "NOT_FOUND", "Order not found.");
    }

    const attempt = await this.repo.latest(orderId);
    const phase =
      attempt && ACTIVE.includes(attempt.state) ? "resume" : "retry";

    return {
      enabled: Boolean(this.provider),
      orderStatus: order.status,
      amountCentavos: order.total_centavos,
      currency: order.currency,
      expiresAt: order.expires_at,
      requestKey: `${orderId}:maya:${phase}:${attempt?.id || "first"}`,
      canStart:
        Boolean(this.provider) &&
        order.status === "pending_payment" &&
        order.expires_at > new Date() &&
        (!attempt || !ACTIVE.includes(attempt.state)),
      attempt: attempt
        ? {
            id: attempt.id,
            state: attempt.state,
            checkoutUrl:
              attempt.state === "pending" &&
              order.status === "pending_payment" &&
              order.expires_at > new Date()
                ? safeUrl(attempt.checkout_url)
                : null,
          }
        : null,
    };
  }

  async start(userId, orderId, key) {
    if (!this.provider) {
      throw new AppError(
        503,
        "PAYMENT_UNAVAILABLE",
        "Maya sandbox is not configured."
      );
    }

    await this.info(userId, orderId);
    await this.reservations.expireOne(orderId);

    const hash = createHash("sha256")
      .update(JSON.stringify({ orderId, provider: "maya" }))
      .digest("hex");

    const prepared = await this.repo.transaction(async (tx) => {
      const order = await this.repo.lockOwned(orderId, userId, tx);

      if (!order) {
        throw new AppError(404, "NOT_FOUND", "Order not found.");
      }

      const old = await this.repo.paymentKey(userId, key, tx);

      if (old) {
        if (old.request_sha256 !== hash) {
          throw new AppError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "Use a new key for a different order."
          );
        }

        return {
          attempt: await this.repo.attempt(old.payment_attempt_id, tx),
          create: false,
        };
      }

      if (
        order.status !== "pending_payment" ||
        order.expires_at <= new Date()
      ) {
        throw new AppError(
          409,
          "ORDER_NOT_PAYABLE",
          "This order is no longer awaiting payment."
        );
      }

      const latest = await this.repo.latest(orderId, tx);

      if (latest && ACTIVE.includes(latest.state)) {
        await this.repo.rememberPayment(
          userId, key, hash, orderId, latest.id, tx
        );

        return { attempt: latest, create: false };
      }

      const holds = await this.repo.holds(orderId, tx);

      if (!this.completeHolds(order, holds)) {
        throw new AppError(
          409,
          "RESERVATION_UNAVAILABLE",
          "The rice reservation needs review."
        );
      }

      const attempt = await this.repo.createAttempt(
        {
          id: randomUUID(),
          order_id: orderId,
          state: "creating",
          expected_amount_centavos: order.total_centavos,
          expected_currency: order.currency,
          reservation_generation: holds[0].generation,
        },
        tx
      );

      const expiresAt = new Date(
        Math.max(+order.expires_at, Date.now() + 65 * 60000)
      );

      await this.repo.extend(orderId, expiresAt, tx);
      await this.repo.rememberPayment(
        userId, key, hash, orderId, attempt.id, tx
      );

      return { attempt, create: true };
    });

    if (prepared.create) {
      const attempt = prepared.attempt;
      let checkout;

      try {
        const redirectUrl = Object.fromEntries(
          ["success", "failure", "cancel"].map((result) => {
            const url = new URL(`/orders/${orderId}`, this.origin);
            url.searchParams.set("payment", result);
            return [result, url.href];
          })
        );

        checkout = await this.provider.createCheckout({
          amountCentavos: attempt.expected_amount_centavos,
          reference: attempt.id,
          redirectUrl,
        });
      } catch (error) {
                reportMayaFailure("checkout_start", error);

        const rejected = [400, 401, 403, 422].includes(error.httpStatus);

        await this.repo.transaction(async (tx) => {
          await this.repo.lockOrder(orderId, tx);

          const current = await this.repo.attempt(attempt.id, tx);

          if (current.state === "creating") {
            await this.repo.updateAttempt(
              attempt.id,
              {
                state: rejected ? "failed" : "uncertain",
                error_code: rejected
                  ? "MAYA_CREATE_REJECTED"
                  : "MAYA_CREATE_UNCONFIRMED",
              },
              tx
            );
          }
        });

        if (rejected) {
          throw new AppError(
            502,
            "PAYMENT_CREATE_REJECTED",
            "Maya could not create the payment session. Please try again later."
          );
        }

        throw new AppError(
          503,
          "PAYMENT_UNCERTAIN",
          "We are checking whether Maya created your payment session. Check payment status before trying again."
        );
      }

      await this.repo.transaction(async (tx) => {
        await this.repo.lockOrder(orderId, tx);

        const current = await this.repo.attempt(attempt.id, tx);

        if (ACTIVE.includes(current.state)) {
          await this.repo.updateAttempt(
            attempt.id,
            {
              state: "pending",
              checkout_reference: checkout.checkoutId,
              checkout_url: checkout.redirectUrl,
              error_code: null,
            },
            tx
          );
        }
      });
    }

    return this.info(userId, orderId);
  }

  completeHolds(order, holds) {
    const weights = new Map();

    for (const item of order.order_items) {
      weights.set(
        item.product_id,
        (weights.get(item.product_id) || 0) +
          item.pack_weight_grams * item.quantity
      );
    }

    return (
      holds.length > 0 &&
      holds.length === weights.size &&
      holds.every(
        (hold) =>
          weights.get(hold.product_id) === hold.weight_grams &&
          hold.generation === holds[0].generation
      )
    );
  }

  async sync(userId, orderId) {
    await this.info(userId, orderId);

    const attempt = await this.repo.latest(orderId);

    if (this.provider && attempt && ACTIVE.includes(attempt.state)) {
      try {
        await this.reconcile(attempt.id);
      }       catch (error) {
        reportMayaFailure("payment_sync", error);

        throw new AppError(
          503,
          "PAYMENT_CHECK_UNAVAILABLE",
          "Payment confirmation is temporarily unavailable. Please check again shortly.",
        );
      }
    }

    await this.reservations.expireOne(orderId);

    return this.info(userId, orderId);
  }

  async reconcile(attemptId) {
    const attempt = await this.repo.attempt(attemptId);

    if (!attempt || !this.provider || !ACTIVE.includes(attempt.state)) {
      return;
    }

    if (
      attempt.state === "creating" &&
      +attempt.created_at > Date.now() - 20000
    ) {
      return;
    }

    let payment;

    if (attempt.checkout_reference) {
      payment = await this.provider.getPayment(attempt.checkout_reference);
    } else {
      const matches = await this.provider.getByReference(attempt.id);

      if (!matches.length) {
        await this.repo.transaction(async (tx) => {
          const order = await this.repo.lockOrder(attempt.order_id, tx);
          const current = await this.repo.attempt(attempt.id, tx);

          if (!ACTIVE.includes(current.state)) return;

          await this.repo.updateAttempt(
            current.id,
            {
              state: "uncertain",
              error_code: "MAYA_REFERENCE_NOT_FOUND",
            },
            tx
          );

          if (Date.now() - +current.created_at > 70 * 60000) {
            await this.repo.mark(
              order,
              "payment_review",
              current.id,
              "Payment session creation could not be confirmed; the reservation remains held for review.",
              tx
            );
          }
        });

        return;
      }

      if (matches.length !== 1) {
        return this.review(attempt, "MAYA_MULTIPLE_PAYMENTS");
      }

      payment = matches[0];
    }

    const order = await this.repo.order(attempt.order_id);

    if (
      order.expires_at <= new Date() &&
      !payment.isPaid &&
      !TERMINAL[payment.status]
    ) {
      try {
        await this.provider.cancelPayment(payment.id);
      } catch {
        // Maya may already be processing the payment.
      }

      payment = await this.provider.getPayment(payment.id);
    }

    return this.apply(attemptId, payment);
  }

  async review(attempt, code) {
    return this.repo.transaction(async (tx) => {
      const order = await this.repo.lockOrder(attempt.order_id, tx);
      const current = await this.repo.attempt(attempt.id, tx);

      if (!ACTIVE.includes(current.state)) return;

      await this.repo.updateAttempt(
        current.id,
        { state: "mismatch", error_code: code },
        tx
      );

      await this.repo.mark(
        order,
        "payment_review",
        current.id,
        "Payment details require review; stock remains reserved.",
        tx
      );
    });
  }

  async apply(attemptId, payment) {
    const initial = await this.repo.attempt(attemptId);

    return this.repo.transaction(async (tx) => {
      const order = await this.repo.lockOrder(initial.order_id, tx);
      const attempt = await this.repo.attempt(attemptId, tx);

      if (!ACTIVE.includes(attempt.state)) return;

      const amount = paymentCentavos(payment.amount);

      if (
        (attempt.checkout_reference &&
          attempt.checkout_reference !== payment.id) ||
        payment.reference !== attempt.id ||
        amount !== attempt.expected_amount_centavos ||
        payment.currency !== attempt.expected_currency ||
        order.total_centavos !== attempt.expected_amount_centavos ||
        order.currency !== attempt.expected_currency
      ) {
        await this.repo.updateAttempt(
          attemptId,
          { state: "mismatch", error_code: "MAYA_EVIDENCE_MISMATCH" },
          tx
        );

        await this.repo.mark(
          order,
          "payment_review",
          attemptId,
          "The payment identity, amount or currency needs review; stock remains reserved.",
          tx
        );

        return;
      }

      const verified = {
        checkout_reference: payment.id,
        verified_amount_centavos: amount,
        verified_currency: payment.currency,
        verified_at: new Date(),
        error_code: null,
      };

      if (
        ["PAYMENT_SUCCESS", "CAPTURED"].includes(payment.status) &&
        payment.isPaid === true
      ) {
        const holds = await this.repo.holds(order.id, tx);

        await this.repo.lockInventory(
          holds.map((hold) => hold.product_id),
          tx
        );

        const stocks = new Map();

        for (const hold of holds) {
          stocks.set(
            hold.product_id,
            await this.repo.stock(hold.product_id, tx)
          );
        }

        const valid =
          ["pending_payment", "payment_review"].includes(order.status) &&
          this.completeHolds(order, holds) &&
          holds.every(
            (hold) =>
              hold.generation === attempt.reservation_generation &&
              stocks.get(hold.product_id)?.reserved_grams >=
                BigInt(hold.weight_grams) &&
              stocks.get(hold.product_id)?.on_hand_grams >=
                BigInt(hold.weight_grams)
          );

        await this.repo.updateAttempt(
          attemptId,
          {
            ...verified,
            state: "succeeded",
            payment_reference: payment.id,
          },
          tx
        );

        if (!valid) {
          await this.repo.mark(
            order,
            "payment_review",
            attemptId,
            "Payment verified, but the rice reservation needs review before fulfillment.",
            tx
          );

          return;
        }

        await this.repo.consume(order, attempt, holds, stocks, tx);

        await this.repo.mark(
          order,
          "paid",
          attemptId,
          "Maya sandbox payment verified; reserved rice and coupon committed.",
          tx
        );
      } else if (TERMINAL[payment.status] && payment.isPaid === false) {
        await this.repo.updateAttempt(
          attemptId,
          { ...verified, state: TERMINAL[payment.status] },
          tx
        );
      } else {
        await this.repo.updateAttempt(
          attemptId,
          { ...verified, state: "pending" },
          tx
        );
      }
    });
  }

  async reconcileDue() {
    if (!this.provider) return;

    const attempts = await this.repo.due();

    await Promise.allSettled(
      attempts.map(async ({ id }) => {
        try {
          await this.reconcile(id);
        } catch {
          await this.repo.touch(id);
        }
      })
    );
  }
}