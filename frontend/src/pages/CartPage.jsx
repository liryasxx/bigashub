import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  LockKeyhole,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { api, money, kg } from "../api/client";
import { EmptyState, ErrorBox } from "../components/Layout";
import { RiceArt } from "../components/RiceArt";

export function CartPage() {
  const navigate = useNavigate();

  const {
    user,
    ready,
    cart,
    cartEditor: editor,
    online,
  } = useApp();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [coupon, setCoupon] = useState("");
  const [couponQuote, setCouponQuote] = useState(null);

  function change(action, ...args) {
    setError("");
    setCouponQuote(null);
    editor[action](...args);
  }

  async function applyCoupon(event) {
    event.preventDefault();

    if (
      busy ||
      !online ||
      editor.pending ||
      editor.needsRefresh
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setCouponQuote(null);

    try {
      const result = await api("/quotes", {
        method: "POST",
        body: {
          items: cart.items.map((item) => ({
            packOptionId: item.packOptionId,
            quantity: item.quantity,
          })),
          ...(coupon.trim()
            ? { couponCode: coupon.trim() }
            : {}),
        },
      });

      setCouponQuote(result.data);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (!ready || (user && !cart)) {
    return (
      <div className="page-width loading-page">
        Opening your basket…
      </div>
    );
  }

  if (!user) {
    return (
      <EmptyState
        title="A basket that stays with you."
        link="/login?next=/cart"
        label="Sign in"
      >
        Sign in to save your rice and return to your basket
        from another device.
      </EmptyState>
    );
  }

  if (!cart.items.length) {
    return (
      <EmptyState title="Good rice starts here.">
        Your cart is empty. Find a new favourite for your
        everyday table.
      </EmptyState>
    );
  }

  const quote = couponQuote || cart.quote;
  const totals = quote?.totals;

  const blocked =
    busy ||
    !online ||
    editor.pending ||
    editor.needsRefresh;

  return (
    <div className="page-width cart-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow muted">
            YOUR NEXT PANTRY RUN
          </span>

          <h1>
            Your basket
            <span className="heading-count">
              {cart.items.length}
            </span>
          </h1>
        </div>

        <Link className="text-link" to="/">
          Keep shopping
        </Link>
      </div>

      <ErrorBox error={error || editor.error} />

      {editor.needsRefresh && (
        <button
          className="button secondary"
          onClick={editor.refresh}
          disabled={editor.pending || !online}
        >
          Refresh basket
        </button>
      )}

      {cart.warnings.map((warning, index) => (
        <ErrorBox error={warning.message} key={index} />
      ))}

      <div className="cart-grid">
        <div className="cart-items">
          {editor.items.map((item) => {
            const line = quote?.items.find(
              (entry) =>
                entry.packOptionId === item.packOptionId,
            );

            const disabled =
              busy || !online || editor.deleting[item.id];

            return (
              <article className="cart-item" key={item.id}>
                <Link
                  to={"/rice/" + item.productId}
                  className="cart-art"
                >
                  <RiceArt
                    name={item.productName}
                    category={item.categoryName}
                    src={item.imageUrl}
                  />
                </Link>

                <div className="cart-item-copy">
                  <Link
                    className="cart-name"
                    to={"/rice/" + item.productId}
                  >
                    {item.productName}
                  </Link>

                  <p>
                    {item.formatLabel}
                    {" · "}
                    {kg(item.packWeightGrams * item.quantity)}
                    {" total"}
                  </p>

                  <div className="stepper">
                    <button
                      type="button"
                      aria-label={`Remove one ${item.productName} pack`}
                      disabled={disabled || item.quantity <= 1}
                      onClick={() => change("step", item, -1)}
                    >
                      <Minus size={15} />
                    </button>

                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="1000"
                      step="1"
                      aria-label={`Quantity of ${item.formatLabel} packs of ${item.productName}`}
                      value={item.quantityInput}
                      disabled={disabled}
                      onChange={(event) =>
                        change("edit", item, event.target.value)
                      }
                      onBlur={() => editor.commit(item)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          editor.commit(item);
                        }

                        if (event.key === "Escape") {
                          event.preventDefault();
                          editor.cancel(item);
                        }
                      }}
                    />

                    <button
                      type="button"
                      aria-label={`Add one ${item.productName} pack`}
                      disabled={
                        disabled || item.quantity >= 1000
                      }
                      onClick={() => change("step", item, 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>

                <div className="cart-item-end">
                  <strong>
                    {line
                      ? money(line.lineTotalCentavos)
                      : "—"}
                  </strong>

                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${item.productName} from cart`}
                    disabled={disabled}
                    onClick={() => change("remove", item)}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </article>
            );
          })}

          <div
            className="cart-saved"
            role="status"
            aria-live="polite"
          >
            <LockKeyhole size={17} />

            {editor.invalid
              ? "Enter a whole pack quantity from 1 to 1000."
              : editor.pending
                ? "Saving quantities and updating prices…"
                : editor.needsRefresh
                  ? "Refresh your basket to confirm the latest quantities."
                  : "Saved to your account. Type a quantity or use the buttons."}
          </div>
        </div>

        <aside
          className="order-summary"
          aria-busy={editor.pending}
        >
          <h2>Basket summary</h2>

          <p className="summary-note">
            {editor.pending
              ? "Updating prices…"
              : "Quantity counts packs."}
          </p>

          {totals ? (
            <>
              <dl>
                <div>
                  <dt>Rice subtotal</dt>
                  <dd>{money(totals.subtotalCentavos)}</dd>
                </div>

                <div className="green">
                  <dt>Bulk savings</dt>
                  <dd>
                    −{money(totals.bulkDiscountCentavos)}
                  </dd>
                </div>

                {totals.couponDiscountCentavos > 0 && (
                  <div className="green">
                    <dt>Coupon savings</dt>
                    <dd>
                      −{money(totals.couponDiscountCentavos)}
                    </dd>
                  </div>
                )}

                <div>
                  <dt>Local delivery</dt>
                  <dd>{money(totals.shippingCentavos)}</dd>
                </div>

                <div>
                  <dt>Total rice</dt>
                  <dd>{kg(totals.totalWeightGrams)}</dd>
                </div>
              </dl>

              <form
                className="coupon-form"
                onSubmit={applyCoupon}
              >
                <label
                  className="sr-only"
                  htmlFor="coupon"
                >
                  Coupon code
                </label>

                <input
                  id="coupon"
                  placeholder="Have a coupon?"
                  value={coupon}
                  maxLength={40}
                  onChange={(event) => {
                    setCoupon(event.target.value);
                    setCouponQuote(null);
                  }}
                />

                <button
                  type="submit"
                  disabled={blocked}
                >
                  Apply
                </button>
              </form>

              <div className="summary-total">
                <span>Total</span>
                <strong>
                  {money(totals.totalCentavos)}
                </strong>
              </div>
            </>
          ) : (
            <p>
              Your basket needs an updated quote. Resolve
              the stock warning before continuing.
            </p>
          )}

          <button
            className="button full"
            disabled={blocked || !totals}
            onClick={() =>
              navigate(
                "/checkout" +
                  (couponQuote && coupon.trim()
                    ? "?coupon=" +
                      encodeURIComponent(coupon.trim())
                    : ""),
              )
            }
          >
            <ShoppingBag size={18} />
            Continue to checkout
          </button>

          <p className="summary-note">
            Review your delivery details and final prices
            before placing your order.
          </p>

          {couponQuote && (
            <p className="savings">
              Coupon applied to this quote. Eligibility is
              checked again at checkout.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}