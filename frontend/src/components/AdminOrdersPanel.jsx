import { useEffect, useRef, useState } from "react";
import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { ErrorBox } from "./Layout";
import {
  OrderStatus,
  PriceSummary,
  orderDate,
} from "./OrderSummary";

const FILTERS = [
  ["paid", "Paid"],
  ["processing", "Preparing"],
  ["shipped", "Out for delivery"],
  ["delivered", "Delivered"],
  ["pending_payment", "Awaiting payment"],
  ["payment_review", "Payment review"],
  ["cancelled", "Cancelled"],
  ["expired", "Expired"],
];

const ACTIONS = {
  processing: {
    label: "Start preparing",
    message: "Your order is being prepared for delivery.",
  },
  shipped: {
    label: "Dispatch order",
    message: "Your order has been dispatched for delivery.",
  },
  delivered: {
    label: "Mark delivered",
    message:
      "Your rice order has been marked delivered. Thank you for shopping with BigasHub.",
  },
};

export function AdminOrdersPanel({ requestedOrder = null }) {
  const { online, setNotice } = useApp();

  const [query, setQuery] = useState({
    status: "paid",
    search: "",
    page: 1,
  });

  const [search, setSearch] = useState("");

  const [result, setResult] = useState({
    data: [],
    meta: { total: 0, limit: 10 },
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [order, setOrder] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  const updatePending = useRef(false);
  const appliedOrderRequest = useRef(null);

  useEffect(() => {
    if (
      !requestedOrder?.id ||
      busy ||
      appliedOrderRequest.current === requestedOrder
    ) {
      return;
    }

    appliedOrderRequest.current = requestedOrder;

    const search = requestedOrder.orderNumber || "";

    setQuery({
      status: "",
      search,
      page: 1,
    });

    setSearch(search);
    setSelectedId(requestedOrder.id);
    setOrder(null);
    setRevision((value) => value + 1);
  }, [requestedOrder, busy]);

  useEffect(() => {
    if (!online) return;

    const controller = new AbortController();
    let disposed = false;

    const params = new URLSearchParams({
      page: String(query.page),
      limit: "10",
    });

    if (query.status) params.set("status", query.status);
    if (query.search) params.set("search", query.search);

    setLoading(true);
    setError("");

    api("/admin/orders?" + params, {
      signal: controller.signal,
    })
      .then((data) => {
        if (disposed) return;

        const pages = Math.max(
          1,
          Math.ceil(data.meta.total / data.meta.limit),
        );

        if (query.page > pages) {
          setQuery((current) => ({
            ...current,
            page: pages,
          }));
          return;
        }

        setResult(data);
      })
      .catch((failure) => {
        if (!disposed && failure.name !== "AbortError") {
          setError(failure.message);
        }
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [query, revision, online]);

  useEffect(() => {
    if (!selectedId || !online) return;

    const controller = new AbortController();
    let disposed = false;

    setOrder(null);
    setDetailError("");
    setDetailLoading(true);

    api("/admin/orders/" + selectedId, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!disposed) setOrder(data.data);
      })
      .catch((failure) => {
        if (!disposed && failure.name !== "AbortError") {
          setDetailError(failure.message);
        }
      })
      .finally(() => {
        if (!disposed) setDetailLoading(false);
      });

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [selectedId, revision, online]);

  async function advance(event) {
    event.preventDefault();

    const action = ACTIONS[order?.nextStatus];

    if (!online || busy || updatePending.current || !action) {
      return;
    }

    updatePending.current = true;
    setBusy(true);
    setDetailError("");

    try {
      const data = await api(
        `/admin/orders/${order.id}/status`,
        {
          method: "PATCH",
          body: {
            expectedStatus: order.status,
            nextStatus: order.nextStatus,
            reason: action.message,
          },
        },
      );

      setOrder(data.data.order);

      setNotice(
        data.data.changed
          ? "Order updated. The customer can see the update."
          : "This update was already recorded.",
      );

      setRevision((value) => value + 1);
    } catch (failure) {
      setDetailError(failure.message);
    } finally {
      updatePending.current = false;
      setBusy(false);
    }
  }

  const pages = Math.max(
    1,
    Math.ceil(result.meta.total / result.meta.limit),
  );

  return (
    <section
      className="admin-orders-panel"
      aria-labelledby="admin-orders-title"
    >
      <div className="admin-orders-heading">
        <div>
          <h2 id="admin-orders-title">Customer orders</h2>
          <p>
            Paid → Preparing → Out for delivery → Delivered
          </p>
        </div>

        <button
          type="button"
          className="button secondary small"
          disabled={!online || busy || loading}
          onClick={() => setRevision((value) => value + 1)}
        >
          Refresh orders
        </button>
      </div>

      {!online && (
        <p className="checkout-info" role="status">
          Reconnect to load and update current orders.
        </p>
      )}

      <form
        className="admin-orders-filters"
        onSubmit={(event) => {
          event.preventDefault();

          setQuery((current) => ({
            ...current,
            search: search.trim(),
            page: 1,
          }));
        }}
      >
        <label>
          Status
          <select
            value={query.status}
            disabled={busy}
            onChange={(event) =>
              setQuery((current) => ({
                ...current,
                status: event.target.value,
                page: 1,
              }))
            }
          >
            <option value="">All statuses</option>

            {FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Order number or recipient
          <input
            type="search"
            maxLength={80}
            value={search}
            disabled={busy}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search orders"
          />
        </label>

        <button
          type="submit"
          className="button secondary small"
          disabled={!online || busy}
        >
          Search
        </button>
      </form>

      <ErrorBox error={error} />

      <div className="admin-orders-grid">
        <div>
          {loading && online ? (
            <p role="status">Loading orders…</p>
          ) : result.data.length === 0 ? (
            <p>No orders match this filter.</p>
          ) : (
            <ul className="admin-order-list">
              {result.data.map((row) => (
                <li key={row.id}>
                  <div className="admin-order-card-top">
                    <strong>{row.orderNumber}</strong>
                    <OrderStatus status={row.status} />
                  </div>

                  <p>
                    {row.recipientName} · {row.city}
                  </p>

                  <small>{orderDate(row.createdAt)}</small>

                  <div className="admin-order-card-bottom">
                    <span>
                      {kg(row.totals.totalWeightGrams)}
                      {" · "}
                      {money(row.totals.totalCentavos)}
                    </span>

                    <button
                      type="button"
                      className="button secondary small"
                      disabled={!online || busy}
                      aria-pressed={selectedId === row.id}
                      onClick={() => setSelectedId(row.id)}
                    >
                      View order
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <nav
            className="admin-orders-pagination"
            aria-label="Order pages"
          >
            <button
              type="button"
              className="button secondary small"
              disabled={
                !online || busy || loading || query.page <= 1
              }
              onClick={() =>
                setQuery((current) => ({
                  ...current,
                  page: current.page - 1,
                }))
              }
            >
              Previous
            </button>

            <span>
              Page {query.page} of {pages}
            </span>

            <button
              type="button"
              className="button secondary small"
              disabled={
                !online || busy || loading || query.page >= pages
              }
              onClick={() =>
                setQuery((current) => ({
                  ...current,
                  page: current.page + 1,
                }))
              }
            >
              Next
            </button>
          </nav>
        </div>

        <div
          className="admin-order-detail"
          aria-live="polite"
          aria-busy={detailLoading || busy}
        >
          <ErrorBox error={detailError} />

          {detailLoading ? (
            <p>Opening order…</p>
          ) : !order ? (
            <p>
              Select an order to view its rice, delivery details
              and history.
            </p>
          ) : (
            <>
              <div className="admin-order-card-top">
                <h3>{order.orderNumber}</h3>
                <OrderStatus status={order.status} />
              </div>

              <p>Customer: {order.customer.displayName}</p>

              <h3>Rice ordered</h3>

              <ul className="admin-order-items">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.productName}
                      <small>
                        {item.quantity} × {item.formatLabel}
                      </small>
                    </span>

                    <strong>
                      {money(item.lineTotalCentavos)}
                    </strong>
                  </li>
                ))}
              </ul>

              <h3>Deliver to</h3>

              <address className="order-address">
                <strong>{order.shipping.name}</strong>
                <span>{order.shipping.phone}</span>
                <span>{order.shipping.address}</span>
                <span>
                  {order.shipping.city},{" "}
                  {order.shipping.postalCode}
                </span>
              </address>

              <div className="admin-order-totals">
                <PriceSummary totals={order.totals} />
              </div>

              {ACTIONS[order.nextStatus] ? (
                <form
                  className="admin-order-update"
                  onSubmit={advance}
                >
                  <div className="checkout-info">
                    <p>
                      <strong>Automatic customer update</strong>
                      <br />
                      {ACTIONS[order.nextStatus].message}
                    </p>
                  </div>

                  <button
                    type="submit"
                    className="button full"
                    disabled={busy || !online}
                  >
                    {busy
                      ? "Saving update…"
                      : ACTIONS[order.nextStatus].label}
                  </button>
                </form>
              ) : (
                <p className="summary-note">
                  {order.status === "delivered"
                    ? "This order has been delivered."
                    : "This status has no fulfillment action. Only paid orders can enter the delivery workflow."}
                </p>
              )}

              <h3>Order history</h3>

              <ol className="order-history">
                {order.history.map((entry) => (
                  <li key={entry.id}>
                    <OrderStatus status={entry.nextStatus} />
                    <p>{entry.reason}</p>
                    <time dateTime={entry.createdAt}>
                      {orderDate(entry.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
    </section>
  );
}