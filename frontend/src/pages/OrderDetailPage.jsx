import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Package } from "lucide-react";

import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { EmptyState, ErrorBox } from "../components/Layout";
import {
  PriceSummary,
  OrderStatus,
  orderDate,
} from "../components/OrderSummary";
import { PaymentPanel } from "../components/PaymentPanel";

export function OrderDetailPage() {
  const { id } = useParams();
  const { user, ready, online, setNotice } = useApp();

  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("Changed my plans.");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!user || !online) return;

    let controller;
    let disposed = false;

    async function load() {
      controller?.abort();
      controller = new AbortController();

      try {
        const result = await api("/orders/" + id, {
          signal: controller.signal,
        });

        if (!disposed) {
          setOrder(result.data);
          setError("");
        }
      } catch (error) {
        if (!disposed && error.name !== "AbortError") {
          setError(error.message);
        }
      } finally {
        if (!disposed) {
          setLoading(false);
        }
      }
    }

    setOrder(null);
    setLoading(true);
    load();

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        load();
      }
    }, 15000);

    return () => {
      disposed = true;
      controller?.abort();
      clearInterval(timer);
    };
  }, [id, user?.id, online, revision]);

  async function cancel(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const result = await api(`/orders/${id}/cancel`, {
        method: "POST",
        body: { reason },
      });

      setOrder(result.data);
      setRevision((value) => value + 1);

      setNotice(
        "Your order was cancelled and the rice reservation was released.",
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="page-width loading-page">
        Opening your order…
      </div>
    );
  }

  if (!user) {
    return (
      <EmptyState
        icon={Package}
        title="Your order belongs to you."
        link={
          "/login?next=" +
          encodeURIComponent("/orders/" + id)
        }
        label="Sign in"
      >
        Sign in to view this order.
      </EmptyState>
    );
  }

  if (!online) {
    return (
      <EmptyState
        icon={Package}
        title="Reconnect to view this order."
      >
        A live connection is needed for current order and
        reservation details.
      </EmptyState>
    );
  }

  return (
    <div className="page-width order-detail-page">
      <Link className="text-link" to="/orders">
        ← Your orders
      </Link>

      <ErrorBox error={error} />

      {loading ? (
        <p className="loading-page" role="status">
          Opening your order…
        </p>
      ) : !order ? (
        <EmptyState
          icon={Package}
          title="We could not open this order."
          link="/orders"
          label="Your orders"
        >
          Check your connection and make sure this order
          belongs to your account.
        </EmptyState>
      ) : (
        <>
          <div className="order-detail-heading">
            <div>
              <span className="eyebrow muted">
                YOUR RICE ORDER
              </span>

              <h1>{order.orderNumber}</h1>

              <p>Placed {orderDate(order.createdAt)}</p>
            </div>

            <OrderStatus status={order.status} />
          </div>

          {order.status === "pending_payment" && (
            <div className="checkout-info">
              <p>
                Your rice is reserved until{" "}
                {orderDate(order.expiresAt)}. Starting Maya
                payment extends the reservation while
                confirmation is pending.
              </p>
            </div>
          )}

          {order.status === "expired" && (
            <p className="checkout-info">
              The payment period ended. Your rice and coupon
              holds have been released. You can start a new
              basket.
            </p>
          )}

          <div className="checkout-grid">
            <div className="order-detail-main">
              <section className="checkout-card">
                <h2>Your rice</h2>

                <ul className="checkout-lines">
                  {order.items.map((item) => (
                    <li key={item.id}>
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

                        <small>
                          {money(item.basePriceCentavosPerKg)}
                          {" / kg when ordered"}
                        </small>
                      </div>

                      <span>
                        {money(item.lineTotalCentavos)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="checkout-card">
                <h2>Delivery details</h2>

                <address className="order-address">
                  <strong>{order.shipping.name}</strong>
                  <span>{order.shipping.phone}</span>
                  <span>{order.shipping.address}</span>
                  <span>
                    {order.shipping.city},{" "}
                    {order.shipping.postalCode}
                  </span>
                </address>
              </section>

              <section className="checkout-card">
                <h2>Order updates</h2>

                <ol className="order-history">
                  {order.history.map((entry) => (
                    <li key={entry.id}>
                      <OrderStatus
                        status={entry.nextStatus}
                      />

                      <p>{entry.reason}</p>

                      <time dateTime={entry.createdAt}>
                        {orderDate(entry.createdAt)}
                      </time>
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            <aside className="order-summary checkout-summary">
              <h2>Order summary</h2>

              <PriceSummary totals={order.totals} />

              <PaymentPanel
                orderId={id}
                orderStatus={order.status}
                onChanged={() =>
                  setRevision((value) => value + 1)
                }
              />

              {order.couponCode && (
                <p className="summary-note">
                  Coupon: {order.couponCode}
                </p>
              )}

              {order.canCancel && (
                <details className="cancel-order">
                  <summary>Cancel this order</summary>

                  <p>
                    Your reserved rice and coupon will be
                    released.
                  </p>

                  <form onSubmit={cancel}>
                    <label htmlFor="cancel-reason">
                      Reason

                      <textarea
                        id="cancel-reason"
                        rows={2}
                        minLength={3}
                        maxLength={500}
                        required
                        value={reason}
                        onChange={(event) =>
                          setReason(event.target.value)
                        }
                      />
                    </label>

                    <button
                      className="button secondary full"
                      disabled={busy || !online}
                    >
                      {busy
                        ? "Cancelling…"
                        : "Confirm cancellation"}
                    </button>
                  </form>
                </details>
              )}

              <Link
                className="button secondary full"
                to="/"
              >
                Shop rice
              </Link>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}