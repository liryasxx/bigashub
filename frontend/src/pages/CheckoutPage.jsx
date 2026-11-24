import { useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { LockKeyhole, ShoppingBag } from "lucide-react";

import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { EmptyState, ErrorBox } from "../components/Layout";
import { PriceSummary } from "../components/OrderSummary";

export function CheckoutPage() {
  const {
    user,
    ready,
    online,
    refreshCart,
    setNotice,
  } = useApp();

  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [coupon, setCoupon] = useState(
    params.get("coupon") || "",
  );

  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [now, setNow] = useState(Date.now());

  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    city: "Iligan City",
    postalCode: "",
  });

  const attempt = useRef(null);
  const submitting = useRef(false);
  const previewRequest = useRef(null);

  async function review(code = coupon) {
    previewRequest.current?.abort();

    const controller = new AbortController();
    previewRequest.current = controller;

    setLoading(true);
    setError("");
    setPreview(null);

    try {
      const result = await api("/checkout/preview", {
        method: "POST",
        signal: controller.signal,
        body: code.trim()
          ? { couponCode: code.trim() }
          : {},
      });

      setPreview({
        ...result.data,
        couponCode: code.trim().toUpperCase(),
      });
    } catch (error) {
      if (error.name !== "AbortError") {
        setError(error.message);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!user) return;

    attempt.current = null;
    setUncertain(false);

    setForm({
      name: user.displayName,
      phone: "",
      address: "",
      city: "Iligan City",
      postalCode: "",
    });

    review(params.get("coupon") || "");

    return () => previewRequest.current?.abort();
  }, [user?.id]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  async function place(event) {
    event.preventDefault();

    if (
      submitting.current ||
      !online ||
      (!preview && !attempt.current)
    ) {
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError("");

    attempt.current ??= {
      key: preview.idempotencyKey,
      body: {
        quoteToken: preview.quoteToken,
        shipping: { ...form },
      },
    };

    try {
      const result = await api("/checkout", {
        method: "POST",
        body: attempt.current.body,
        headers: {
          "Idempotency-Key": attempt.current.key,
        },
      });

      attempt.current = null;
      setUncertain(false);

      setNotice(
        "Your order is saved. No payment has been collected.",
      );

      void refreshCart().catch(() => {});

      navigate("/orders/" + result.data.order.id, {
        replace: true,
      });
    } catch (error) {
      if (!error.status || error.status >= 500) {
        setUncertain(true);

        setError(
          "We could not confirm the response. Retry this same request or check Your orders before starting another checkout.",
        );
      } else {
        attempt.current = null;
        setUncertain(false);

        const labels = {
          name: "Recipient name",
          phone: "Mobile number",
          address: "Address",
          city: "City",
          postalCode: "Postal code",
        };

        const message = error.details?.length
          ? error.details
              .map((detail) => {
                const key = detail.field.split(".").at(-1);
                const label = labels[key] || "Checkout";

                return `${label}: ${detail.message}`;
              })
              .join(" ")
          : error.message;

        setError(message);

        if (
          [
            "QUOTE_EXPIRED",
            "QUOTE_CHANGED",
            "QUOTE_INVALID",
            "CART_CHANGED",
            "OUT_OF_STOCK",
            "PRODUCT_UNAVAILABLE",
          ].includes(error.code)
        ) {
          setPreview(null);
          void refreshCart().catch(() => {});
        }
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="page-width loading-page">
        Opening checkout…
      </div>
    );
  }

  if (!user) {
    return (
      <EmptyState
        title="Your rice is worth coming home to."
        link="/login?next=/checkout"
        label="Sign in"
      >
        Sign in to place your order.
      </EmptyState>
    );
  }

  const expired =
    preview &&
    Date.parse(preview.quote.expiresAt) <= now;

  const couponChanged =
    preview &&
    coupon.trim().toUpperCase() !== preview.couponCode;

  const field = (key) => ({
    value: form[key],
    onChange: (event) =>
      setForm({
        ...form,
        [key]: event.target.value,
      }),
  });

  return (
    <div className="page-width checkout-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow muted">
            ONE STEP CLOSER TO YOUR TABLE
          </span>
          <h1>Checkout</h1>
        </div>

        <Link className="text-link" to="/cart">
          Back to basket
        </Link>
      </div>

      <div className="checkout-info" role="note">
        <LockKeyhole size={20} />
        <p>
          Place your order to reserve rice for 15 minutes, then continue to Maya sandbox payment from your order page.
        </p>
      </div>

      <ErrorBox error={error} />

      {uncertain && (
        <p className="checkout-help">
          <Link to="/orders">Check Your orders</Link>
          {" · "}
          Your original request will be reused when you retry.
        </p>
      )}

      <div className="checkout-grid">
        <section className="checkout-card">
          <h2>Where should we bring your rice?</h2>

          <form id="checkout-shipping" onSubmit={place}>
            <fieldset disabled={busy || uncertain}>
              <legend className="sr-only">
                Delivery contact and address
              </legend>

              <label htmlFor="shipping-name">
                Recipient name
                <input
                  id="shipping-name"
                  autoComplete="shipping name"
                  minLength={2}
                  maxLength={100}
                  required
                  {...field("name")}
                />
              </label>

              <label htmlFor="shipping-phone">
                Mobile number
                <input
                  id="shipping-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="shipping tel"
                  placeholder="09xxxxxxxxx"
                  maxLength={13}
                  pattern="(?:09[0-9]{9}|\+639[0-9]{9})"
                  required
                  {...field("phone")}
                />
                <small>
                  Use 09xxxxxxxxx or +639xxxxxxxxx.
                </small>
              </label>

              <label htmlFor="shipping-address">
                House, street and barangay
                <textarea
                  id="shipping-address"
                  autoComplete="shipping street-address"
                  minLength={8}
                  maxLength={500}
                  rows={3}
                  required
                  {...field("address")}
                />
              </label>

              <div className="checkout-fields">
                <label htmlFor="shipping-city">
                  City or municipality
                  <input
                    id="shipping-city"
                    autoComplete="shipping address-level2"
                    minLength={2}
                    maxLength={100}
                    required
                    {...field("city")}
                  />
                </label>

                <label htmlFor="shipping-postal">
                  Postal code
                  <input
                    id="shipping-postal"
                    inputMode="numeric"
                    autoComplete="shipping postal-code"
                    pattern="[0-9]{4}"
                    minLength={4}
                    maxLength={4}
                    placeholder="4 digits"
                    required
                    {...field("postalCode")}
                  />
                </label>
              </div>
            </fieldset>
          </form>
        </section>

        <aside className="order-summary checkout-summary">
          <h2>Your order</h2>

          <form
            className="coupon-form"
            onSubmit={(event) => {
              event.preventDefault();
              review();
            }}
          >
            <label
              className="sr-only"
              htmlFor="checkout-coupon"
            >
              Coupon code
            </label>

            <input
              id="checkout-coupon"
              placeholder="Have a coupon?"
              maxLength={40}
              value={coupon}
              disabled={busy || uncertain}
              onChange={(event) =>
                setCoupon(event.target.value)
              }
            />

            <button
              disabled={
                loading || busy || uncertain || !online
              }
            >
              Apply
            </button>
          </form>

          {loading && (
            <p role="status">
              Checking prices and availability…
            </p>
          )}

          {preview && (
            <>
              <ul className="checkout-lines">
                {preview.quote.items.map((item) => (
                  <li key={item.packOptionId}>
                    <div>
                      <strong>{item.productName}</strong>

                      <small>
                        {item.quantity} × {item.formatLabel}
                        {" · "}
                        {kg(
                          item.packWeightGrams *
                            item.quantity,
                        )}
                      </small>
                    </div>

                    <span>
                      {money(item.lineTotalCentavos)}
                    </span>
                  </li>
                ))}
              </ul>

              <PriceSummary
                totals={preview.quote.totals}
              />

              <p className="summary-note">
                Prices, bulk savings and stock are checked
                again when you place your order.
              </p>
            </>
          )}

          {expired && (
            <ErrorBox
              error="This quote expired. Refresh the summary before placing your order."
            />
          )}

          {couponChanged && (
            <p className="summary-note">
              Apply your updated coupon code to refresh
              this summary.
            </p>
          )}

          {(!preview || expired) &&
            !loading &&
            !uncertain && (
              <button
                className="button secondary full"
                type="button"
                disabled={!online || busy}
                onClick={() => review()}
              >
                Refresh order summary
              </button>
            )}

          <button
            className="button full"
            form="checkout-shipping"
            type="submit"
            disabled={
              !online ||
              busy ||
              loading ||
              (!uncertain &&
                (!preview || expired || couponChanged))
            }
          >
            <ShoppingBag size={18} />

            {busy
              ? "Saving your order…"
              : uncertain
                ? "Retry original request"
                : "Place order"}
          </button>

          <p className="summary-note">
            You can view or cancel the pending order from{" "}
            <Link to="/orders">Your orders</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}