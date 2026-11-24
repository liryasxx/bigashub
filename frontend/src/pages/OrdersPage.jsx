import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Package, RefreshCw } from "lucide-react";

import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { EmptyState, ErrorBox } from "../components/Layout";
import {
  OrderStatus,
  orderDate,
} from "../components/OrderSummary";

export function OrdersPage() {
  const { user, ready, online } = useApp();
  const [params, setParams] = useSearchParams();

  const rawPage = Number(params.get("page") || 1);

  const page =
    Number.isInteger(rawPage) && rawPage > 0
      ? Math.min(rawPage, 1000000)
      : 1;

  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!user || !online) return;

    const controller = new AbortController();

    setLoading(true);
    setError("");

    api(`/orders?page=${page}&limit=10`, {
      signal: controller.signal,
    })
      .then(setResult)
      .catch((error) => {
        if (error.name !== "AbortError") {
          setError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [user?.id, online, page, revision]);

  if (!ready) {
    return (
      <div className="page-width loading-page">
        Opening your orders…
      </div>
    );
  }

  if (!user) {
    return (
      <EmptyState
        icon={Package}
        title="Keep your pantry plans together."
        link="/login?next=/orders"
        label="Sign in"
      >
        Sign in to see your orders.
      </EmptyState>
    );
  }

  if (!online) {
    return (
      <EmptyState
        icon={Package}
        title="Reconnect to view your orders."
      >
        Your orders need a live connection so we can show
        their current status.
      </EmptyState>
    );
  }

  return (
    <div className="page-width orders-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow muted">
            YOUR PANTRY PLANS
          </span>
          <h1>Your orders</h1>
        </div>

        <button
          className="button secondary small"
          disabled={loading || !online}
          onClick={() => setRevision((value) => value + 1)}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <ErrorBox error={error} />

      {loading ? (
        <p role="status">Opening your orders…</p>
      ) : !result ? (
        <p>Reconnect and refresh to load your orders.</p>
      ) : (
        <>
          {!result.data.length ? (
            <EmptyState
              icon={Package}
              title={
                page > 1
                  ? "No orders on this page."
                  : "Your pantry story starts here."
              }
              link={page > 1 ? "/orders" : "/"}
              label={page > 1 ? "First page" : "Shop rice"}
            >
              {page > 1
                ? "Return to the first page of your order history."
                : "Your orders will appear here after checkout."}
            </EmptyState>
          ) : (
            <div className="order-list">
              {result.data.map((order) => (
                <article
                  className="order-card"
                  key={order.id}
                >
                  <div className="order-card-top">
                    <div>
                      <Link
                        className="order-number"
                        to={"/orders/" + order.id}
                      >
                        {order.orderNumber}
                      </Link>

                      <p>{orderDate(order.createdAt)}</p>
                    </div>

                    <OrderStatus status={order.status} />
                  </div>

                  <div className="order-card-bottom">
                    <span>
                      {kg(order.totals.totalWeightGrams)} of rice
                    </span>

                    <strong>
                      {money(order.totals.totalCentavos)}
                    </strong>

                    <Link
                      className="text-link"
                      to={"/orders/" + order.id}
                    >
                      View order
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}

          {result.meta.total > 10 && (
            <nav
              className="order-pagination"
              aria-label="Order pages"
            >
              <button
                className="button secondary small"
                disabled={page <= 1 || !online}
                onClick={() =>
                  setParams({ page: String(page - 1) })
                }
              >
                Previous
              </button>

              <span>
                Page {page} of{" "}
                {Math.max(
                  1,
                  Math.ceil(result.meta.total / 10),
                )}
              </span>

              <button
                className="button secondary small"
                disabled={
                  page * 10 >= result.meta.total || !online
                }
                onClick={() =>
                  setParams({ page: String(page + 1) })
                }
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}