import { useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { useAdminWorkspace } from "./AdminWorkspace";
import { ErrorBox } from "./Layout";
import "../admin-dashboard.css";

const periods = [
  ["today", "Today"],
  ["week", "This week"],
  ["month", "This month"],
];

const dayLabel = (day) =>
  new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Manila",
  }).format(new Date(day + "T00:00:00+08:00"));

const updatedLabel = (value) =>
  new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  }).format(new Date(value));

export function AdminDashboardPanel() {
  const { user, online } = useApp();
  const { activeKey, openTab } = useAdminWorkspace();

  const [period, setPeriod] = useState("month");
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setSnapshot(null);
    setError("");

    if (
      !online ||
      activeKey !== "overview" ||
      user?.role !== "admin"
    ) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let disposed = false;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 30000);

    setLoading(true);

    api("/admin/dashboard?period=" + period, {
      signal: controller.signal,
    })
      .then((result) => {
        if (!disposed) {
          setSnapshot({
            ownerId: user.id,
            data: result.data,
          });
        }
      })
      .catch((failure) => {
        if (!disposed) {
          setError(
            timedOut
              ? "The dashboard took too long to load. Please refresh it."
              : failure.message,
          );
        }
      })
      .finally(() => {
        clearTimeout(timer);

        if (!disposed) {
          setLoading(false);
        }
      });

    return () => {
      disposed = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    period,
    revision,
    online,
    activeKey,
    user?.id,
    user?.role,
  ]);

  const data =
    online &&
    snapshot?.ownerId === user?.id &&
    snapshot.data.period === period
      ? snapshot.data
      : null;

  const peak = data
    ? Math.max(
        1,
        ...data.daily.map((day) => day.salesCentavos),
      )
    : 1;

  return (
    <section
      className="bh-dashboard"
      aria-labelledby="dashboard-title"
    >
      <div className="bh-dashboard-heading">
        <div>
          <span className="bh-kicker">
            STORE PERFORMANCE
          </span>

          <h2 id="dashboard-title">Sales overview</h2>

          <p>
            Verified Maya sandbox sales in PHP.
            Payments under review are excluded from sales.
          </p>
        </div>

        <button
          type="button"
          className="button secondary small"
          disabled={!online || loading}
          onClick={() => setRevision((value) => value + 1)}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div
        className="bh-dashboard-periods"
        role="group"
        aria-label="Sales period"
      >
        {periods.map(([value, label]) => (
          <button
            type="button"
            key={value}
            aria-pressed={period === value}
            onClick={() => setPeriod(value)}
          >
            {label}
          </button>
        ))}

        <span>Philippine time · Week starts Monday</span>
      </div>

      {!online && (
        <p className="checkout-info" role="status">
          Reconnect to view current sales and stock.
        </p>
      )}

      <ErrorBox error={error} />

      {online && loading && (
        <p className="bh-dashboard-loading" role="status">
          Loading verified sales…
        </p>
      )}

      {online && !loading && error && (
        <button
          type="button"
          className="button secondary"
          onClick={() => setRevision((value) => value + 1)}
        >
          Try again
        </button>
      )}

      {online && !loading && data && (
        <>
          <p className="bh-dashboard-updated">
            Updated {updatedLabel(data.through)}
            {" · "}Asia/Manila
          </p>

          <div className="bh-dashboard-metrics">
            <article>
              <span>Verified sales</span>
              <strong>
                {money(data.summary.salesCentavos)}
              </strong>
              <small>
                After discounts, including delivery
              </small>
            </article>

            <article>
              <span>Paid orders</span>
              <strong>{data.summary.paidOrders}</strong>
              <small>
                Each verified order counted once
              </small>
            </article>

            <article>
              <span>Rice sold</span>
              <strong>{kg(data.summary.riceGrams)}</strong>
              <small>From paid order snapshots</small>
            </article>

            <article>
              <span>Average order</span>
              <strong>
                {money(data.summary.averageOrderCentavos)}
              </strong>
              <small>Verified sales ÷ paid orders</small>
            </article>
          </div>

          {data.summary.paidOrders === 0 && (
            <p className="checkout-info">
              No verified sales in this period. Pending,
              cancelled and expired unpaid orders do not
              count as sales.
            </p>
          )}

          <section
            className="bh-dashboard-card"
            aria-labelledby="dashboard-attention"
          >
            <div className="bh-dashboard-card-heading">
              <div>
                <h3 id="dashboard-attention">
                  Needs attention
                </h3>
                <p>Current orders across all dates</p>
              </div>

              <button
                type="button"
                className="button secondary small"
                onClick={() => openTab("orders")}
              >
                Open orders
                <ArrowUpRight
                  size={16}
                  aria-hidden="true"
                />
              </button>
            </div>

            <dl className="bh-dashboard-attention">
              <div>
                <dt>Awaiting preparation</dt>
                <dd>
                  {data.attention.awaitingPreparation}
                </dd>
              </div>

              <div>
                <dt>Being prepared</dt>
                <dd>{data.attention.preparing}</dd>
              </div>

              <div>
                <dt>Out for delivery</dt>
                <dd>{data.attention.outForDelivery}</dd>
              </div>

              <div>
                <dt>Payment review</dt>
                <dd>{data.attention.paymentReview}</dd>
              </div>
            </dl>
          </section>

          <div className="bh-dashboard-grid">
            <section
              className="bh-dashboard-card"
              aria-labelledby="dashboard-daily"
            >
              <div className="bh-dashboard-card-heading">
                <div>
                  <h3 id="dashboard-daily">Daily sales</h3>
                  <p>By payment verification date</p>
                </div>
              </div>

              <div
                className="bh-dashboard-scroll"
                role="region"
                aria-label="Daily sales table"
                tabIndex={0}
              >
                <table className="bh-dashboard-table">
                  <caption className="sr-only">
                    Daily verified sales and paid order counts
                  </caption>

                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Sales</th>
                      <th scope="col">Orders</th>
                    </tr>
                  </thead>

                  <tbody>
                    {data.daily.map((day) => (
                      <tr key={day.day}>
                        <th scope="row">
                          {dayLabel(day.day)}
                        </th>

                        <td>
                          {money(day.salesCentavos)}

                          <div
                            className="bh-dashboard-track"
                            aria-hidden="true"
                          >
                            <span
                              style={{
                                width: `${
                                  (day.salesCentavos / peak) *
                                  100
                                }%`,
                              }}
                            />
                          </div>
                        </td>

                        <td>{day.paidOrders}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="bh-dashboard-side">
              <section
                className="bh-dashboard-card"
                aria-labelledby="dashboard-best"
              >
                <div className="bh-dashboard-card-heading">
                  <div>
                    <h3 id="dashboard-best">
                      Best-selling rice
                    </h3>
                    <p>
                      Top five by kilograms sold in this period
                    </p>
                  </div>
                </div>

                {data.topProducts.length ? (
                  <ol className="bh-dashboard-list">
                    {data.topProducts.map((product) => (
                      <li key={product.productId}>
                        <div>
                          <strong>
                            {product.productName}
                          </strong>

                          <small>
                            {product.packCount} packs sold
                          </small>
                        </div>

                        <b>{kg(product.weightGrams)}</b>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="bh-dashboard-empty">
                    Your best sellers will appear after a
                    verified sale.
                  </p>
                )}
              </section>

              <section
                className="bh-dashboard-card"
                aria-labelledby="dashboard-stock"
              >
                <div className="bh-dashboard-card-heading">
                  <div>
                    <h3 id="dashboard-stock">Low stock</h3>

                    <p>
                      Active rice below{" "}
                      {kg(data.lowStockThresholdGrams)}
                      {" "}available · all dates
                    </p>
                  </div>

                  <button
                    type="button"
                    className="button secondary small"
                    onClick={() => openTab("inventory")}
                  >
                    Inventory
                    <ArrowUpRight
                      size={16}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {data.lowStock.length ? (
                  <>
                    <ul className="bh-dashboard-list">
                      {data.lowStock.map((product) => (
                        <li key={product.productId}>
                          <div>
                            <strong>
                              {product.productName}
                            </strong>

                            <small>{product.sku}</small>
                          </div>

                          <b
                            className={
                              product.availableGrams === 0
                                ? "bh-dashboard-zero"
                                : ""
                            }
                          >
                            {kg(product.availableGrams)}
                          </b>
                        </li>
                      ))}
                    </ul>

                    <p className="bh-dashboard-footnote">
                      Showing {data.lowStock.length} of{" "}
                      {data.lowStockTotal} low-stock products.
                      Available stock excludes reservations.
                    </p>
                  </>
                ) : (
                  <p className="bh-dashboard-empty">
                    No active products are below the stock
                    threshold.
                  </p>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </section>
  );
}