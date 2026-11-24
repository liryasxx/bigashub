import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Minus, Plus, Trash2, LockKeyhole } from "lucide-react";
import { useApp } from "../context/AppContext";
import { api, money, kg } from "../api/client";
import { EmptyState, ErrorBox } from "../components/Layout";
import { RiceArt } from "../components/RiceArt";
export function CartPage() {
  const navigate = useNavigate();
  const { user, ready, cart, setCart, refreshCart, online } = useApp(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [coupon, setCoupon] = useState(""),
    [couponQuote, setCouponQuote] = useState(null);
  async function change(id, count, remove = false) {
    setBusy(true);
    setError("");
    setCouponQuote(null);
    try {
      const r = await api("/cart/items/" + id, {
        method: remove ? "DELETE" : "PATCH",
        body: remove ? undefined : { quantity: count },
      });
      if (r) setCart(r.data);
      else await refreshCart();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function applyCoupon(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setCouponQuote(null);
    try {
      const r = await api("/quotes", {
        method: "POST",
        body: {
          items: cart.items.map((i) => ({
            packOptionId: i.packOptionId,
            quantity: i.quantity,
          })),
          ...(coupon.trim() ? { couponCode: coupon.trim() } : {}),
        },
      });
      setCouponQuote(r.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!ready)
    return <div className="page-width loading-page">Opening your basket…</div>;
  if (!user)
    return (
      <EmptyState
        title="A basket that stays with you."
        link="/login?next=/cart"
        label="Sign in"
      >
        Sign in to save your rice and return to your basket from another device.
      </EmptyState>
    );
  if (!cart)
    return <div className="page-width loading-page">Opening your basket…</div>;
  if (!cart.items.length)
    return (
      <EmptyState title="Good rice starts here.">
        Your cart is empty. Find a new favourite for your everyday table.
      </EmptyState>
    );
  const q = couponQuote || cart.quote,
    t = q?.totals;
  return (
    <div className="page-width cart-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow muted">YOUR NEXT PANTRY RUN</span>
          <h1>
            Your basket
            <span className="heading-count">{cart.items.length}</span>
          </h1>
        </div>
        <Link className="text-link" to="/">
          Keep shopping
        </Link>
      </div>
      <ErrorBox error={error} />
      {cart.warnings.map((w, i) => (
        <ErrorBox error={w.message} key={i} />
      ))}
      <div className="cart-grid">
        <div className="cart-items">
          {cart.items.map((item) => {
            const line = q?.items.find(
              (i) => i.packOptionId === item.packOptionId,
            );
            return (
              <article className="cart-item" key={item.id}>
                <Link to={"/rice/" + item.productId} className="cart-art">
                  <RiceArt name={item.productName} category={item.categoryName} src={item.imageUrl} />
                </Link>
                <div className="cart-item-copy">
                  <Link className="cart-name" to={"/rice/" + item.productId}>
                    {item.productName}
                  </Link>
                  <p>
                    {item.formatLabel} ·{" "}
                    {kg(item.packWeightGrams * item.quantity)} total
                  </p>
                  <div className="stepper">
                    <button
                      aria-label={`Remove one ${item.productName} pack`}
                      disabled={busy || !online || item.quantity <= 1}
                      onClick={() => change(item.id, item.quantity - 1)}
                    >
                      <Minus size={15} />
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      aria-label={`Add one ${item.productName} pack`}
                      disabled={busy || !online || item.quantity >= 1000}
                      onClick={() => change(item.id, item.quantity + 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
                <div className="cart-item-end">
                  <strong>{line ? money(line.lineTotalCentavos) : "—"}</strong>
                  <button
                    className="icon-button"
                    aria-label={`Remove ${item.productName} from cart`}
                    disabled={busy || !online}
                    onClick={() => change(item.id, 0, true)}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </article>
            );
          })}
          <div className="cart-saved">
            <LockKeyhole size={17} />
            Saved to your account. Ready when you are.
          </div>
        </div>
        <aside className="order-summary">
          <h2>Basket summary</h2>
          {t ? (
            <>
              <dl>
                <div>
                  <dt>Rice subtotal</dt>
                  <dd>{money(t.subtotalCentavos)}</dd>
                </div>
                <div className="green">
                  <dt>Bulk savings</dt>
                  <dd>−{money(t.bulkDiscountCentavos)}</dd>
                </div>
                {t.couponDiscountCentavos > 0 && (
                  <div className="green">
                    <dt>Coupon savings</dt>
                    <dd>−{money(t.couponDiscountCentavos)}</dd>
                  </div>
                )}
                <div>
                  <dt>Local delivery</dt>
                  <dd>{money(t.shippingCentavos)}</dd>
                </div>
                <div>
                  <dt>Total rice</dt>
                  <dd>{kg(t.totalWeightGrams)}</dd>
                </div>
              </dl>
              <form className="coupon-form" onSubmit={applyCoupon}>
                <label className="sr-only" htmlFor="coupon">
                  Coupon code
                </label>
                <input
                  id="coupon"
                  placeholder="Have a coupon?"
                  value={coupon}
                  onChange={(e) => {
  setCoupon(e.target.value);
  setCouponQuote(null);
}}
                  maxLength="40"
                />
                <button disabled={busy || !online} type="submit">
                  Apply
                </button>
              </form>
              <div className="summary-total">
                <span>Total</span>
                <strong>{money(t.totalCentavos)}</strong>
              </div>
            </>
          ) : (
            <p>
              Your basket needs an updated quote. Resolve the stock warning
              before continuing.
            </p>
          )}
                    <button
            className="button full"
            type="button"
            disabled={busy || !online || !t}
            onClick={() =>
              navigate(
                "/checkout" +
                  (couponQuote && coupon.trim()
                    ? "?coupon=" + encodeURIComponent(coupon.trim())
                    : ""),
              )
            }
          >
            <ShoppingBag size={18} />
            Continue to checkout
          </button>

          <p className="summary-note">
            Review your delivery details and final prices before
            placing your order.
          </p>
          {couponQuote && (
            <p className="savings">
              Coupon applied to this quote. Eligibility is checked again at
              checkout.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
