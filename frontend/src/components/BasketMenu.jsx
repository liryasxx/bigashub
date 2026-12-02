import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  ShoppingBasket,
  X,
} from "lucide-react";
import { kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { GrainMark, RiceArt } from "./RiceArt";
import "../basket-menu.css";

export function BasketMenu({ onOpenChange }) {
  const { user, ready, cart, cartEditor, online } = useApp();

  const location = useLocation();
  const id = useId();

  const root = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);

  const [open, setOpen] = useState(false);

  const owner = user
    ? `${user.id}:${user.role}`
    : "guest";

  const loading = !ready || Boolean(user && !cart);

  const items = user
    ? cartEditor?.items || cart?.items || []
    : [];

  const count = items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  const weight = items.reduce(
    (total, item) =>
      total + item.packWeightGrams * item.quantity,
    0,
  );

  const changing = Boolean(
    cartEditor?.pending ||
    cartEditor?.invalid ||
    cartEditor?.needsRefresh,
  );

  const quote =
    !loading &&
    online &&
    !changing &&
    cart?.quote &&
    Date.parse(cart.quote.expiresAt) > Date.now()
      ? cart.quote
      : null;

  const total = quote?.totals?.totalCentavos;

  function close(restoreFocus = false) {
    setOpen(false);

    if (restoreFocus) {
      trigger.current?.focus();
    }
  }

  useEffect(() => {
    setOpen(false);
  }, [location.key, owner]);

  useEffect(() => {
    onOpenChange?.(open);

    return () => {
      onOpenChange?.(false);
    };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;

    panel.current?.focus({ preventScroll: true });

    const outside = (event) => {
      if (!root.current?.contains(event.target)) {
        close();
      }
    };

    const escape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    };

    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);

    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (user?.role === "admin") return null;

  return (
    <div className="bh-basket-menu" ref={root}>
      <button
        type="button"
        className="bh-basket-trigger"
        ref={trigger}
        aria-label={
          loading
            ? "Open basket, loading"
            : `Open basket, ${count} ${
                count === 1 ? "pack" : "packs"
              }`
        }
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <ShoppingBasket size={21} aria-hidden="true" />

        <span className="bh-basket-copy">
          <strong>Rice basket</strong>
          <small>
            {loading
              ? "Checking basket…"
              : count
                ? `${kg(weight)} selected`
                : "Choose your rice"}
          </small>
        </span>

        <b className="bh-basket-count" aria-hidden="true">
          {loading ? "—" : String(count).padStart(2, "0")}
        </b>

        <ChevronDown
          size={14}
          className="bh-basket-chevron"
          aria-hidden="true"
        />
      </button>

      {open && (
        <section
          className="bh-basket-panel"
          id={id}
          ref={panel}
          tabIndex={-1}
          role="dialog"
          aria-labelledby={`${id}-title`}
        >
          <header className="bh-basket-heading">
            <div>
              <span>BASKET PREVIEW</span>
              <h2 id={`${id}-title`}>Your rice basket</h2>
            </div>

            <button
              type="button"
              className="bh-basket-close"
              aria-label="Close basket preview"
              onClick={() => close(true)}
            >
              <X size={19} />
            </button>
          </header>

          <div className="bh-basket-content">
            {loading ? (
              <p className="bh-basket-message" role="status">
                Loading your saved basket…
              </p>
            ) : !user ? (
              <div className="bh-basket-empty">
                <GrainMark size={34} />
                <h3>Save your rice selections</h3>
                <p>
                  Sign in to keep your basket linked to
                  your account.
                </p>
              </div>
            ) : !items.length ? (
              <div className="bh-basket-empty">
                <GrainMark size={34} />
                <h3>No rice added yet</h3>
                <p>
                  Choose a variety and pack size from
                  the catalog.
                </p>
              </div>
            ) : (
              <>
                <div className="bh-basket-facts">
                  <span>
                    {count} {count === 1 ? "pack" : "packs"}
                  </span>
                  <strong>{kg(weight)} of rice</strong>
                </div>

                {!online && (
                  <p
                    className="bh-basket-message"
                    role="status"
                  >
                    Offline · saved selections. Prices will
                    be checked when you reconnect.
                  </p>
                )}

                {changing && (
                  <p
                    className="bh-basket-message"
                    role="status"
                  >
                    {cartEditor?.needsRefresh
                      ? "Open your basket to refresh quantities and prices."
                      : "Updating your basket…"}
                  </p>
                )}

                <ul className="bh-basket-items">
                  {items.slice(0, 4).map((item) => {
                    const line = quote?.items.find(
                      (entry) =>
                        entry.packOptionId === item.packOptionId,
                    );

                    return (
                      <li key={item.id}>
                        <Link
                          className="bh-basket-product"
                          to={
                            `/rice/${encodeURIComponent(item.productId)}` +
                            `?pack=${encodeURIComponent(item.packOptionId)}`
                          }
                          onClick={() => close()}
                        >
                          <span className="bh-basket-photo">
                            <RiceArt
                              name={item.productName}
                              category={item.categoryName}
                              src={item.imageUrl}
                            />
                          </span>

                          <span className="bh-basket-item-copy">
                            <strong>{item.productName}</strong>
                            <small>
                              {item.formatLabel} · {item.quantity}{" "}
                              {item.quantity === 1 ? "pack" : "packs"}
                            </small>
                          </span>

                          <span className="bh-basket-line-price">
                            {line
                              ? money(line.lineTotalCentavos)
                              : "Review price"}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {items.length > 4 && (
                  <p className="bh-basket-more">
                    Showing 4 of {items.length} selections.
                  </p>
                )}

                {cart?.warnings?.[0] && (
                  <p
                    className="bh-basket-warning"
                    role="status"
                  >
                    {cart.warnings[0].message}
                  </p>
                )}
              </>
            )}
          </div>

          <footer className="bh-basket-footer">
            {user && !loading && items.length > 0 && (
              <>
                <div className="bh-basket-estimate">
                  <span>Before coupons</span>
                  <strong>
                    {Number.isSafeInteger(total)
                      ? money(total)
                      : "Review in basket"}
                  </strong>
                </div>

                <p>
                  Includes quoted delivery. Review coupons
                  in your basket.
                </p>
              </>
            )}

            <Link
              className="bh-basket-review"
              to={
                !ready || user
                  ? "/cart"
                  : "/login?next=%2Fcart"
              }
              onClick={() => close()}
            >
              {!ready
                ? "Open basket"
                : !user
                  ? "Sign in to save your basket"
                  : items.length
                    ? "Review basket"
                    : "Open basket"}

              <ArrowRight size={18} aria-hidden="true" />
            </Link>

            {user && !loading && !items.length && (
              <Link
                className="bh-basket-browse"
                to="/"
                onClick={() => close()}
              >
                Browse the rice catalog
              </Link>
            )}
          </footer>
        </section>
      )}
    </div>
  );
}