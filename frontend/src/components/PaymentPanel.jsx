import { useEffect, useRef, useState } from "react";
import { api, money } from "../api/client";
import { useApp } from "../context/AppContext";

const ACTIVE = ["creating", "pending", "uncertain"];

export function PaymentPanel({ orderId, orderStatus, onChanged }) {
  const { online } = useApp();

  const [payment, setPayment] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [revision, setRevision] = useState(0);

  const callback = useRef(onChanged);
  const pendingKey = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    callback.current = onChanged;
  }, [onChanged]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (
      !online ||
      !["pending_payment", "payment_review"].includes(orderStatus)
    ) {
      return;
    }

    let disposed = false;
    let running = false;
    const controller = new AbortController();

    async function load() {
      if (running || disposed) return;

      running = true;
      setChecking(true);

      try {
        let response = await api(`/orders/${orderId}/payment`, {
          signal: controller.signal,
        });

        if (!disposed) setPayment(response.data);

        if (
          response.data.enabled &&
          ACTIVE.includes(response.data.attempt?.state)
        ) {
          response = await api(`/orders/${orderId}/payment/sync`, {
            method: "POST",
            body: {},
            signal: controller.signal,
          });
        }

        if (disposed) return;

        setPayment(response.data);
        setError("");

        if (
          response.data.attempt &&
          !ACTIVE.includes(response.data.attempt.state)
        ) {
          pendingKey.current = null;
        }

        if (response.data.orderStatus !== orderStatus) {
          callback.current?.();
        }
      } catch (e) {
        if (!disposed && e.name !== "AbortError") {
          setError(e.message);
        }
      } finally {
        running = false;
        if (!disposed) setChecking(false);
      }
    }

    load();

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 15000);

    return () => {
      disposed = true;
      controller.abort();
      clearInterval(timer);
    };
  }, [orderId, orderStatus, online, revision]);

  async function pay() {
    if (!payment || busy || !online) return;

    setBusy(true);
    setError("");

    pendingKey.current ??= payment.requestKey;

    try {
      const response = await api(`/orders/${orderId}/payment`, {
        method: "POST",
        body: {},
        headers: {
          "Idempotency-Key": pendingKey.current,
        },
      });

      if (!mounted.current) return;

      setPayment(response.data);

      if (response.data.orderStatus !== orderStatus) {
        callback.current?.();
        return;
      }

      const link = response.data.attempt?.checkoutUrl;

      if (link) {
        const url = new URL(link);

        if (
          ![
            "https://payments-web-sandbox.paymaya.com",
            "https://payments-web-sandbox.maya.ph",
          ].includes(url.origin) ||
          url.username ||
          url.password
        ) {
          throw new Error("The payment link could not be verified.");
        }

        window.location.assign(url.href);
      } else {
        setRevision((value) => value + 1);
      }
    } catch (e) {
      if (!mounted.current) return;

      if (e.code === "PAYMENT_CREATE_REJECTED") {
        pendingKey.current = null;
      }

      try {
        const latest = await api(`/orders/${orderId}/payment`);

        if (mounted.current) {
          setPayment(latest.data);

          if (
            latest.data.attempt &&
            !ACTIVE.includes(latest.data.attempt.state)
          ) {
            pendingKey.current = null;
          }
        }
      } catch {
        // Keep the last known state until the next check.
      }

      if (mounted.current) setError(e.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  if (orderStatus === "paid") {
    return (
      <div className="checkout-info">
        <p>Payment confirmed. Thank you for your order.</p>
      </div>
    );
  }

  if (!["pending_payment", "payment_review"].includes(orderStatus)) {
    return null;
  }

  return (
    <section className="payment-panel" aria-label="Maya sandbox payment">
      <p className="eyebrow muted">SANDBOX PAYMENT</p>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {orderStatus === "payment_review" ? (
        <p>
          Your payment needs review. Please keep this order number for
          reference.
        </p>
      ) : (
        <>
          {payment?.enabled === false && (
            <p>Payments are temporarily unavailable.</p>
          )}

          {payment?.attempt?.state === "uncertain" && (
            <p>
              We are confirming your payment session. Check its status
              before trying again.
            </p>
          )}

          {payment?.attempt?.state === "creating" && (
            <p>Your payment session is being prepared.</p>
          )}

          {["failed", "cancelled", "expired"].includes(
            payment?.attempt?.state
          ) && (
            <p>
              Your previous payment did not complete. You can try again
              while your rice is reserved.
            </p>
          )}

          {payment?.enabled &&
            (payment.canStart || payment.attempt?.checkoutUrl) && (
              <button
                type="button"
                className="button primary full"
                disabled={busy || !online}
                onClick={pay}
              >
                {busy
                  ? "Opening Maya…"
                  : payment.attempt?.checkoutUrl
                    ? "Continue payment"
                    : `Pay ${money(payment.amountCentavos)} with Maya`}
              </button>
            )}

          <p className="summary-note">
            Complete this test payment on Maya’s checkout page.
            Available payment methods depend on the sandbox merchant.
          </p>
        </>
      )}

      <button
        type="button"
        className="button secondary full"
        disabled={busy || checking || !online}
        onClick={() => setRevision((value) => value + 1)}
      >
        {checking ? "Checking payment…" : "Check payment status"}
      </button>
    </section>
  );
}