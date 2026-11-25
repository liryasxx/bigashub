import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { EmptyState, ErrorBox } from "../components/Layout";
import {
  PriceSummary,
  OrderStatus,
  orderDate,
} from "../components/OrderSummary";
import { PaymentPanel } from "../components/PaymentPanel";

import "../order-details.css";

const STEPS = [
  ["paid", "Payment verified"],
  ["processing", "Preparing"],
  ["shipped", "Out for delivery"],
  ["delivered", "Delivered"],
];

const COPY = {
  pending_payment: [
    "Your rice is reserved",
    "Complete your Maya sandbox payment to move your order into preparation.",
  ],
  paid: [
    "Payment received. We’ll take it from here.",
    "Your payment was verified. The store can now prepare your rice.",
  ],
  processing: [
    "Your rice is being prepared",
    "The store is getting your order ready for dispatch.",
  ],
  shipped: [
    "Your rice is on the way",
    "The store has dispatched your order. Keep your phone available for delivery.",
  ],
  delivered: [
    "Delivered to your door",
    "The store has marked your order delivered. Thank you for shopping with BigasHub.",
  ],
  cancelled: [
    "This order was cancelled",
    "The rice reservation and coupon hold have been released.",
  ],
  expired: [
    "Your reservation has ended",
    "The payment period ended and the rice reservation was released. You can start a new basket.",
  ],
  payment_review: [
    "Your payment needs a closer look",
    "The store needs to review the payment or rice reservation before fulfillment.",
  ],
};

const date = (value) => (value ? orderDate(value) : "—");

function OrderReceipt({ order }) {
  useEffect(() => {
    document.body.classList.add("bh-has-order-receipt");

    return () => {
      document.body.classList.remove("bh-has-order-receipt");
    };
  }, []);

  const { receipt, totals: t, shipping: s } = order;

  return createPortal(
    <article className="bh-order-receipt" aria-hidden="true">
      <header>
        <div>
          <h1>BigasHub</h1>
          <p>Order receipt</p>
        </div>
        <strong>Sandbox test payment</strong>
      </header>

      <p>
        This receipt records a Maya sandbox test. No real payment
        was collected.
      </p>

      <dl className="bh-receipt-meta">
        <div>
          <dt>Order number</dt>
          <dd>{order.orderNumber}</dd>
        </div>
        <div>
          <dt>Order placed</dt>
          <dd>{date(order.createdAt)}</dd>
        </div>
        <div>
          <dt>Payment verified</dt>
          <dd>{date(receipt.paidAt)}</dd>
        </div>
        <div>
          <dt>Payment reference</dt>
          <dd>{receipt.paymentReference}</dd>
        </div>
        <div>
          <dt>Payment method</dt>
          <dd>Maya Checkout · Sandbox</dd>
        </div>
      </dl>

      <h2>Delivery details</h2>

      <address>
        {s.name}
        <br />
        {s.phone}
        <br />
        {s.address}
        <br />
        {s.city}, {s.postalCode}
      </address>

      <h2>Rice ordered</h2>

      <table>
        <thead>
          <tr>
            <th>Product / pack</th>
            <th>Qty</th>
            <th>Weight</th>
            <th>Line total</th>
          </tr>
        </thead>

        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td>
                {item.productName}
                <br />
                <small>
                  {item.formatLabel} ·{" "}
                  {money(item.basePriceCentavosPerKg)} / kg
                </small>
              </td>
              <td>{item.quantity}</td>
              <td>
                {kg(item.packWeightGrams * item.quantity)}
              </td>
              <td>{money(item.lineTotalCentavos)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p>
        Line totals include bulk savings. Coupon savings and
        delivery are shown below.
      </p>

      <dl className="bh-receipt-totals">
        <div>
          <dt>Rice subtotal</dt>
          <dd>{money(t.subtotalCentavos)}</dd>
        </div>
        <div>
          <dt>Bulk savings</dt>
          <dd>−{money(t.bulkDiscountCentavos)}</dd>
        </div>

        {t.couponDiscountCentavos > 0 && (
          <div>
            <dt>
              Coupon savings
              {order.couponCode ? ` (${order.couponCode})` : ""}
            </dt>
            <dd>−{money(t.couponDiscountCentavos)}</dd>
          </div>
        )}

        <div>
          <dt>Delivery</dt>
          <dd>{money(t.shippingCentavos)}</dd>
        </div>
        <div>
          <dt>Total rice</dt>
          <dd>{kg(t.totalWeightGrams)}</dd>
        </div>
        <div className="bh-receipt-total">
          <dt>Total verified · {receipt.currency}</dt>
          <dd>{money(receipt.amountCentavos)}</dd>
        </div>
      </dl>

      <footer>
        Thank you for shopping with BigasHub. Keep this order
        number and payment reference for your records.
      </footer>
    </article>,
    document.body,
  );
}

export function OrderDetailPage() {
  const { id } = useParams();
  const { user, ready, online, setNotice } = useApp();

  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("Changed my plans.");
  const [revision, setRevision] = useState(0);

  const activeRead = useRef(null);
  const cancelPending = useRef(false);

  const scope = `${user?.id || "guest"}:${id}`;
  const currentScope = useRef(scope);
  currentScope.current = scope;

  const order = record?.scope === scope ? record.order : null;

  useEffect(() => {
    setReason("Changed my plans.");
  }, [scope]);

  useEffect(() => {
    if (!ready || !user || !online) return;

    let disposed = false;
    let running = false;

    const load = async () => {
      if (
        disposed ||
        running ||
        cancelPending.current === scope
      ) {
        return;
      }

      running = true;
      setLoading(true);

      const controller = new AbortController();
      activeRead.current = controller;

      let timedOut = false;

      const timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 20000);

      try {
        const result = await api(`/orders/${id}`, {
          signal: controller.signal,
        });

        if (!disposed && !controller.signal.aborted) {
          setRecord({ scope, order: result.data });
          setError("");
        }
      } catch (failure) {
        if (disposed) return;

        if (timedOut) {
          setError(
            "Order details took too long to load. Please refresh.",
          );
        } else if (failure.name !== "AbortError") {
          if ([401, 403, 404].includes(failure.status)) {
            setRecord(null);
          }

          setError(failure.message);
        }
      } finally {
        clearTimeout(timeout);

        if (activeRead.current === controller) {
          activeRead.current = null;
        }

        running = false;

        if (!disposed) setLoading(false);
      }
    };

    setError("");
    load();

    const refreshVisible = () => {
      if (document.visibilityState === "visible") load();
    };

    const timer = setInterval(refreshVisible, 15000);

    document.addEventListener(
      "visibilitychange",
      refreshVisible,
    );

    return () => {
      disposed = true;
      activeRead.current?.abort();
      clearInterval(timer);

      document.removeEventListener(
        "visibilitychange",
        refreshVisible,
      );
    };
  }, [id, user?.id, ready, online, revision]);

  async function cancel(event) {
    event.preventDefault();

    if (!online || cancelPending.current || !order?.canCancel) {
      return;
    }

    const requestedScope = scope;

    cancelPending.current = requestedScope;
    activeRead.current?.abort();

    setBusy(true);
    setError("");

    try {
      const result = await api(`/orders/${id}/cancel`, {
        method: "POST",
        body: { reason },
        signal: AbortSignal.timeout(30000),
      });

      if (currentScope.current !== requestedScope) return;

      setRecord({
        scope: requestedScope,
        order: result.data,
      });

      setNotice(
        "Your order was cancelled and the rice reservation was released.",
      );
    } catch (failure) {
      if (currentScope.current === requestedScope) {
        setError(
          failure.name === "TimeoutError" ||
            failure.name === "AbortError"
            ? "We could not confirm the cancellation. Refresh this order before trying again."
            : failure.message,
        );
      }
    } finally {
      cancelPending.current = false;
      setBusy(false);

      if (currentScope.current === requestedScope) {
        setRevision((value) => value + 1);
      }
    }
  }

  if (!ready) {
    return (
      <div className="page-width loading-page" role="status">
        Opening your order…
      </div>
    );
  }

  if (!user) {
    return (
      <EmptyState
        icon={Package}
        title="Sign in to view your order"
        link={
          "/login?next=" +
          encodeURIComponent(`/orders/${id}`)
        }
        label="Sign in"
      >
        Your order details are available in your account.
      </EmptyState>
    );
  }

  if (!online) {
    return (
      <EmptyState
        icon={Package}
        title="Reconnect to view your order"
      >
        A live connection is needed for current payment and
        delivery details.
      </EmptyState>
    );
  }

  const phase = order
    ? STEPS.findIndex(([status]) => status === order.status)
    : -1;

  const copy = COPY[order?.status] || [
    "Order details",
    "Check the latest updates below.",
  ];

  const packs =
    order?.items.reduce(
      (total, item) => total + item.quantity,
      0,
    ) || 0;

  return (
    <div className="page-width bh-order-page">
      <Link className="bh-order-back" to="/orders">
        <ArrowLeft size={16} /> Your orders
      </Link>

      <ErrorBox error={error} />

      {!order ? (
        loading ? (
          <p className="loading-page" role="status">
            Opening your order…
          </p>
        ) : (
          <EmptyState
            icon={Package}
            title="We could not open this order"
            link="/orders"
            label="Your orders"
          >
            Refresh the page or choose an order from your
            account.
          </EmptyState>
        )
      ) : (
        <>
          <header className="bh-order-header">
            <div>
              <span className="eyebrow muted">
                YOUR PURCHASE
              </span>

              <h1>Order details</h1>

              <p className="bh-order-number">
                {order.orderNumber}
              </p>

              <p>Placed {date(order.createdAt)}</p>
            </div>

            <div className="bh-order-actions">
              {order.receipt && (
                <button
                  type="button"
                  className="button secondary small"
                  onClick={() => window.print()}
                  disabled={busy || loading}
                >
                  <Printer size={16} /> Print / Save PDF
                </button>
              )}

              <button
                type="button"
                className="button secondary small"
                disabled={loading || busy}
                onClick={() =>
                  setRevision((value) => value + 1)
                }
              >
                <RefreshCw size={16} />
                {loading ? "Refreshing…" : "Refresh"}
              </button>
            </div>
          </header>

          <section
            className="bh-order-progress"
            aria-labelledby="bh-order-status-title"
          >
            <div className="bh-order-progress-top">
              <span className="eyebrow muted">
                ORDER STATUS
              </span>

              <OrderStatus status={order.status} />
            </div>

            <h2 id="bh-order-status-title">{copy[0]}</h2>
            <p>{copy[1]}</p>

            {order.status === "pending_payment" &&
              order.expiresAt && (
                <p className="bh-order-reservation">
                  Reserved until {date(order.expiresAt)}.
                  Starting payment extends the reservation
                  while confirmation is pending.
                </p>
              )}

            {(phase >= 0 ||
              order.status === "pending_payment") && (
              <ol
                className="bh-order-steps"
                aria-label="Delivery progress"
              >
                {STEPS.map(([status, label], index) => {
                  const entry = order.history.find(
                    (item) => item.nextStatus === status,
                  );

                  return (
                    <li
                      key={status}
                      className={
                        index < phase
                          ? "is-complete"
                          : index === phase
                            ? "is-current"
                            : ""
                      }
                      aria-current={
                        index === phase ? "step" : undefined
                      }
                    >
                      <span
                        className="bh-order-step-dot"
                        aria-hidden="true"
                      >
                        {index < phase ? (
                          <Check size={16} />
                        ) : (
                          index + 1
                        )}
                      </span>

                      <div>
                        <strong>{label}</strong>

                        {entry && (
                          <time dateTime={entry.createdAt}>
                            {date(entry.createdAt)}
                          </time>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <div className="bh-order-layout">
            <aside
              className="bh-order-aside"
              aria-label="Payment and order total"
            >
              <section
                className="bh-order-card"
                id="bh-order-payment"
              >
                <span className="eyebrow muted">
                  ORDER TOTAL
                </span>

                <h2>Payment summary</h2>

                <PriceSummary totals={order.totals} />

                {order.couponCode && (
                  <p className="bh-order-coupon">
                    Coupon applied:{" "}
                    <strong>{order.couponCode}</strong>
                  </p>
                )}

                {order.receipt ? (
                  <div className="bh-order-payment-proof">
                    <ShieldCheck size={21} />

                    <div>
                      <strong>Sandbox payment verified</strong>
                      <p>{date(order.receipt.paidAt)}</p>
                      <small>Payment reference</small>
                      <code>
                        {order.receipt.paymentReference}
                      </code>
                    </div>
                  </div>
                ) : [
                    "pending_payment",
                    "payment_review",
                  ].includes(order.status) ? (
                  <PaymentPanel
                    key={scope}
                    orderId={id}
                    orderStatus={order.status}
                    onChanged={() =>
                      setRevision((value) => value + 1)
                    }
                  />
                ) : (
                  <p className="bh-order-note">
                    A receipt is available when this order has
                    a matching verified payment.
                  </p>
                )}

                <p className="bh-order-note">
                  Maya sandbox · Academic demo · No real
                  payment collected.
                </p>

                <Link
                  className="button secondary full"
                  to="/"
                >
                  Continue shopping
                </Link>

                {order.canCancel && (
                  <details className="bh-order-cancel">
                    <summary>Cancel this order</summary>

                    <p>
                      This releases your reserved rice and
                      coupon hold.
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
                          disabled={busy}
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
              </section>
            </aside>

            <div className="bh-order-main">
              <section
                className="bh-order-card"
                aria-labelledby="bh-order-items-title"
              >
                <div className="bh-order-card-heading">
                  <h2 id="bh-order-items-title">
                    Rice in your order
                  </h2>

                  <span>
                    {packs} {packs === 1 ? "pack" : "packs"}
                    {" · "}
                    {kg(order.totals.totalWeightGrams)}
                  </span>
                </div>

                <ul className="bh-order-items">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <span
                        className="bh-order-pack"
                        aria-hidden="true"
                      >
                        <Package size={23} />
                      </span>

                      <div>
                        <h3>{item.productName}</h3>

                        <p>
                          {item.quantity} × {item.formatLabel}
                          {" · "}
                          {kg(
                            item.packWeightGrams *
                              item.quantity,
                          )}
                        </p>

                        <small>
                          {money(item.basePriceCentavosPerKg)}
                          {" / kg when ordered"}
                        </small>
                      </div>

                      <strong>
                        {money(item.lineTotalCentavos)}
                      </strong>
                    </li>
                  ))}
                </ul>

                <p className="bh-order-note">
                  Item totals include bulk savings. Coupon
                  savings and delivery are shown in your
                  payment summary.
                </p>
              </section>

              <section
                className="bh-order-card"
                aria-labelledby="bh-order-delivery-title"
              >
                <div className="bh-order-card-heading">
                  <h2 id="bh-order-delivery-title">
                    Delivery details
                  </h2>
                  <MapPin size={20} aria-hidden="true" />
                </div>

                <address className="bh-order-address">
                  <strong>{order.shipping.name}</strong>
                  <span>{order.shipping.phone}</span>
                  <span>{order.shipping.address}</span>
                  <span>
                    {order.shipping.city},{" "}
                    {order.shipping.postalCode}
                  </span>
                </address>
              </section>

              <section
                className="bh-order-card"
                aria-labelledby="bh-order-updates-title"
              >
                <h2 id="bh-order-updates-title">
                  Order updates
                </h2>

                <ol className="bh-order-history">
                  {[...order.history]
                    .reverse()
                    .map((entry) => (
                      <li key={entry.id}>
                        <div>
                          <OrderStatus
                            status={entry.nextStatus}
                          />

                          <time dateTime={entry.createdAt}>
                            {date(entry.createdAt)}
                          </time>
                        </div>

                        <p>{entry.reason}</p>
                      </li>
                    ))}
                </ol>
              </section>
            </div>
          </div>

          {order.receipt && (
            <OrderReceipt key={scope} order={order} />
          )}
        </>
      )}
    </div>
  );
}