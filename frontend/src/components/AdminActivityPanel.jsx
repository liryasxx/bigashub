import { useEffect, useId, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { useAdminWorkspace } from "./AdminWorkspace";
import { ErrorBox } from "./Layout";
import "../admin-activity.css";

const CATEGORIES = [
  ["products", "Products"],
  ["coupons", "Coupons"],
  ["inventory", "Inventory"],
  ["orders", "Orders"],
  ["account", "Admin sign-ins"],
];
const ACTIONS = {
  "product.deleted": "Product deleted",
  "coupon.deleted": "Coupon deleted",
  "product.created": "Product created",
  "product.updated": "Product updated",
  "coupon.created": "Coupon created",
  "coupon.updated": "Coupon updated",
  "inventory.adjusted": "Stock adjusted",
  "order.status_changed": "Order status updated",
  "auth.login": "Admin signed in",
};

const FIELDS = {
  name: "Product name",
  sku: "SKU",
  categoryId: "Category ID",
  categoryName: "Category",
  description: "Description",
  imageUrl: "Photo path",
  priceCentavosPerKg: "Price per kg",
  active: "Active",
  version: "Record version",
  packWeights: "Available packs",
  code: "Coupon code",
  type: "Coupon type",
  value: "Coupon discount",
  minSpendCentavos: "Minimum spend",
  startsAt: "Starts",
  expiresAt: "Expires",
  totalLimit: "Total use limit",
  perCustomerLimit: "Uses per customer",
  onHandGrams: "Rice on hand",
  status: "Order status",
};

const STATUS = {
  paid: "Paid",
  processing: "Preparing",
  shipped: "Out for delivery",
  delivered: "Delivered",
};

const empty = () => ({
  category: "",
  search: "",
  from: "",
  to: "",
});

const date = (value) =>
  new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));

function value(field, input, snapshot) {
  if (
    input === undefined ||
    input === null ||
    input === ""
  ) {
    return "—";
  }

  if (
    ["priceCentavosPerKg", "minSpendCentavos"].includes(
      field,
    )
  ) {
    return money(input);
  }

  if (field === "onHandGrams") return kg(input);

  if (field === "packWeights") {
    return input.map(kg).join(", ");
  }

  if (field === "active") {
    return input ? "Enabled" : "Disabled";
  }

  if (["startsAt", "expiresAt"].includes(field)) {
    return date(input);
  }

  if (field === "value") {
    return snapshot.type === "percentage"
      ? `${input / 100}%`
      : money(input);
  }

  if (field === "status") {
    return STATUS[input] || input;
  }

  return String(input);
}

export function AdminActivityPanel() {
  const { user, online } = useApp();
  const { activeKey, openOrder } = useAdminWorkspace();
  const fieldId = useId();

  const [draft, setDraft] = useState(empty);

  const [query, setQuery] = useState(() => ({
    ...empty(),
    page: 1,
  }));

  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  const queryKey = JSON.stringify(query);

  useEffect(() => {
    setSnapshot(null);
    setError("");

    if (
      !online ||
      activeKey !== "activity" ||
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

    const params = new URLSearchParams({
      page: String(query.page),
      limit: "10",
    });

    for (const key of [
      "category",
      "search",
      "from",
      "to",
    ]) {
      if (query[key]) params.set(key, query[key]);
    }

    setLoading(true);

    api("/admin/activity?" + params, {
      signal: controller.signal,
    })
      .then((result) => {
        if (disposed) return;

        const pages = Math.max(
          1,
          Math.ceil(result.meta.total / result.meta.limit),
        );

        if (query.page > pages) {
          setQuery((current) => ({
            ...current,
            page: pages,
          }));
          return;
        }

        setSnapshot({
          ownerId: user.id,
          queryKey,
          result,
        });
      })
      .catch((failure) => {
        if (!disposed) {
          setError(
            timedOut
              ? "Activity logs took too long to load. Please refresh."
              : failure.message,
          );
        }
      })
      .finally(() => {
        clearTimeout(timer);
        if (!disposed) setLoading(false);
      });

    return () => {
      disposed = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    query,
    queryKey,
    revision,
    online,
    activeKey,
    user?.id,
    user?.role,
  ]);

  const result =
    online &&
    activeKey === "activity" &&
    user?.role === "admin" &&
    snapshot?.ownerId === user.id &&
    snapshot.queryKey === queryKey
      ? snapshot.result
      : null;

  const pages = result
    ? Math.max(
        1,
        Math.ceil(result.meta.total / result.meta.limit),
      )
    : 1;

  const edit = (key, input) =>
    setDraft((current) => ({
      ...current,
      [key]: input,
    }));

  function reset() {
    setDraft(empty());
    setQuery({ ...empty(), page: 1 });
  }

  return (
    <section
      className="bh-activity"
      aria-labelledby={`${fieldId}-title`}
    >
      <div className="bh-activity-heading">
        <div>
          <span className="bh-kicker">STORE RECORDS</span>
          <h2 id={`${fieldId}-title`}>Activity log</h2>
          <p>
            Who changed what, and when. Times use Asia/Manila.
          </p>
        </div>

        <button
          type="button"
          className="button secondary small"
          disabled={!online || loading}
          onClick={() => setRevision((n) => n + 1)}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh log
        </button>
      </div>

      <form
        className="bh-activity-filters"
        onSubmit={(event) => {
          event.preventDefault();

          setQuery({
            ...draft,
            search: draft.search.trim(),
            page: 1,
          });
        }}
      >
        <label htmlFor={`${fieldId}-category`}>
          Activity
          <select
            id={`${fieldId}-category`}
            value={draft.category}
            disabled={!online}
            onChange={(event) =>
              edit("category", event.target.value)
            }
          >
            <option value="">All activity</option>

            {CATEGORIES.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor={`${fieldId}-search`}>
          Admin or item
          <input
            id={`${fieldId}-search`}
            type="search"
            maxLength={80}
            value={draft.search}
            disabled={!online}
            onChange={(event) =>
              edit("search", event.target.value)
            }
            placeholder="Name, rice, coupon or order"
          />
        </label>

        <label htmlFor={`${fieldId}-from`}>
          From
          <input
            id={`${fieldId}-from`}
            type="date"
            value={draft.from}
            disabled={!online}
            onChange={(event) =>
              edit("from", event.target.value)
            }
          />
        </label>

        <label htmlFor={`${fieldId}-to`}>
          Through
          <input
            id={`${fieldId}-to`}
            type="date"
            value={draft.to}
            min={draft.from || undefined}
            disabled={!online}
            onChange={(event) =>
              edit("to", event.target.value)
            }
          />
        </label>

        <div className="bh-activity-filter-actions">
          <button
            className="button small"
            disabled={!online}
          >
            Apply filters
          </button>

          <button
            type="button"
            className="button secondary small"
            disabled={!online}
            onClick={reset}
          >
            Clear
          </button>
        </div>
      </form>

      {!online && (
        <p className="checkout-info" role="status">
          Reconnect to view current activity logs.
        </p>
      )}

      <ErrorBox error={error} />

      {online && loading && (
        <p className="bh-activity-empty" role="status">
          Loading activity…
        </p>
      )}

      {online && !loading && error && (
        <button
          type="button"
          className="button secondary"
          onClick={() => setRevision((n) => n + 1)}
        >
          Try again
        </button>
      )}

      {result && !loading && (
        <>
          <p className="bh-activity-count" role="status">
            {result.meta.total} matching{" "}
            {result.meta.total === 1 ? "entry" : "entries"}
          </p>

          {!result.data.length ? (
            <div className="bh-activity-empty">
              <h3>No activity matches these filters.</h3>

              <p>
                New admin sign-ins and saved changes appear
                here after activity logging is installed.
              </p>

              <button
                type="button"
                className="button secondary small"
                onClick={reset}
              >
                Show all activity
              </button>
            </div>
          ) : (
            <div className="bh-activity-list">
              {result.data.map((entry) => {
                const before = entry.before || {};
                const after = entry.after || {};

                const fields = [
                  ...new Set([
                    ...Object.keys(before),
                    ...Object.keys(after),
                  ]),
                ].filter(
                  (key) =>
                    JSON.stringify(before[key]) !==
                      JSON.stringify(after[key]) ||
                    (key === "value" &&
                      before.type !== after.type),
                );

                return (
                  <article
                    className="bh-activity-card"
                    key={entry.id}
                  >
                    <div className="bh-activity-card-heading">
                      <h3>
                        {ACTIONS[entry.action] || entry.action}
                      </h3>

                      <span>
                        {CATEGORIES.find(
                          ([key]) => key === entry.category,
                        )?.[1] || entry.category}
                      </span>
                    </div>

                    <strong className="bh-activity-subject">
                      {entry.subjectLabel}
                    </strong>

                    <p className="bh-activity-meta">
                      By {entry.actorName}
                      {" · "}
                      <time dateTime={entry.createdAt}>
                        {date(entry.createdAt)}
                      </time>
                    </p>

                    {entry.reason && (
                      <p className="bh-activity-reason">
                        {entry.reason}
                      </p>
                    )}

                    {entry.category === "orders" && (
                      <button
                        type="button"
                        className="button secondary small"
                        onClick={() =>
                          openOrder({
                            id: entry.subjectId,
                            orderNumber: entry.subjectLabel,
                          })
                        }
                      >
                        Open order
                        <ArrowUpRight
                          size={16}
                          aria-hidden="true"
                        />
                      </button>
                    )}

                    {fields.length > 0 && (
                      <details className="bh-activity-details">
                        <summary>
                          View changes · {fields.length}{" "}
                          {fields.length === 1
                            ? "field"
                            : "fields"}
                        </summary>

                        <div className="bh-activity-table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th scope="col">Field</th>
                                <th scope="col">Before</th>
                                <th scope="col">After</th>
                              </tr>
                            </thead>

                            <tbody>
                              {fields.map((field) => (
                                <tr key={field}>
                                  <th scope="row">
                                    {FIELDS[field] || field}
                                  </th>

                                  <td>
                                    {value(
                                      field,
                                      before[field],
                                      before,
                                    )}
                                  </td>

                                  <td>
                                    {value(
                                      field,
                                      after[field],
                                      after,
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <nav
            className="bh-activity-pagination"
            aria-label="Activity log pages"
          >
            <button
              type="button"
              className="button secondary small"
              disabled={query.page <= 1}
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
              disabled={query.page >= pages}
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
        </>
      )}
    </section>
  );
}