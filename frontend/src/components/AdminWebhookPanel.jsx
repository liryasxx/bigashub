import { useEffect, useId, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";

import { api } from "../api/client";
import { useApp } from "../context/AppContext";
import { useAdminWorkspace } from "./AdminWorkspace";
import { ErrorBox } from "./Layout";
import { OrderStatus } from "./OrderSummary";

import "../admin-webhooks.css";

const states = [
  ["received", "Queued"],
  ["processing", "Processing"],
  ["processed", "Processed"],
  ["retry", "Retry scheduled"],
  ["review", "Needs review"],
  ["ignored", "Ignored"],
];

const labels = Object.fromEntries(states);

const date = (value) =>
  value
    ? new Intl.DateTimeFormat("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Manila",
      }).format(new Date(value))
    : "—";

export function AdminWebhookPanel() {
  const { user, online } = useApp();
  const { activeKey, openOrder } = useAdminWorkspace();

  const fieldId = useId();

  const [query, setQuery] = useState({
    state: "",
    page: 1,
  });

  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  const queryKey = `${query.state}:${query.page}`;

  useEffect(() => {
    setSnapshot(null);
    setError("");

    if (
      !online ||
      activeKey !== "webhooks" ||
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

    if (query.state) {
      params.set("state", query.state);
    }

    setLoading(true);

    api("/admin/webhook-events?" + params, {
      signal: controller.signal,
    })
      .then((result) => {
        if (disposed) return;

        const pages = Math.max(
          1,
          Math.ceil(
            result.meta.total / result.meta.limit,
          ),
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
              ? "Webhook events took too long to load. Please refresh."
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
    snapshot?.ownerId === user?.id &&
    snapshot.queryKey === queryKey
      ? snapshot.result
      : null;

  const data = result?.data;

  const pages = result
    ? Math.max(
        1,
        Math.ceil(result.meta.total / result.meta.limit),
      )
    : 1;

  return (
    <section
      className="bh-webhooks"
      aria-labelledby="webhooks-title"
    >
      <div className="bh-webhooks-heading">
        <div>
          <span className="bh-kicker">
            PAYMENT OPERATIONS
          </span>

          <h2 id="webhooks-title">Webhook events</h2>

          <p>
            Saved Maya notifications. Times use Asia/Manila.
          </p>
        </div>

        <button
          type="button"
          className="button secondary small"
          disabled={!online || loading}
          onClick={() => setRevision((value) => value + 1)}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh events
        </button>
      </div>

      <p className="bh-webhooks-note">
        “Processed” describes event handling. Check the linked
        payment and order statuses separately. Invalid or
        unsigned requests are rejected before storage.
      </p>

      <div className="bh-webhooks-filter">
        <label htmlFor={fieldId}>
          Processing status

          <select
            id={fieldId}
            value={query.state}
            disabled={!online}
            onChange={(event) =>
              setQuery({
                state: event.target.value,
                page: 1,
              })
            }
          >
            <option value="">All statuses</option>

            {states.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        {data && (
          <p role="status">
            {result.meta.total} matching events
            {" · "}Updated {date(data.updatedAt)}
          </p>
        )}
      </div>

      {!online && (
        <p className="checkout-info" role="status">
          Reconnect to view current webhook events.
        </p>
      )}

      <ErrorBox error={error} />

      {online && loading && (
        <p className="bh-webhooks-empty" role="status">
          Loading webhook events…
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
          <div
            className="bh-webhooks-stats"
            aria-label="Counts across all statuses"
          >
            <article>
              <span>All saved events</span>
              <strong>{data.counts.total}</strong>
            </article>

            <article>
              <span>Pending work</span>
              <strong>
                {data.counts.received +
                  data.counts.processing +
                  data.counts.retry}
              </strong>
            </article>

            <article>
              <span>Processed</span>
              <strong>{data.counts.processed}</strong>
            </article>

            <article>
              <span>Needs review</span>
              <strong>{data.counts.review}</strong>
            </article>
          </div>

          {!data.events.length ? (
            <div className="bh-webhooks-empty">
              <h3>
                {data.counts.total
                  ? "No events match this status."
                  : "No webhook events yet."}
              </h3>

              <p>
                {data.counts.total
                  ? "Choose another status or show all events."
                  : "A genuine signed Maya notification will appear here after it reaches your registered callback. The unsigned 401 test does not create an event."}
              </p>

              {query.state && (
                <button
                  type="button"
                  className="button secondary small"
                  onClick={() =>
                    setQuery({ state: "", page: 1 })
                  }
                >
                  Show all events
                </button>
              )}
            </div>
          ) : (
            <div className="bh-webhooks-list">
              {data.events.map((event) => (
                <article
                  className="bh-webhook-card"
                  key={event.id}
                >
                  <div className="bh-webhook-top">
                    <h3>{event.eventType}</h3>

                    <span
                      className={`bh-webhook-state is-${event.state}`}
                    >
                      {labels[event.state] || event.state}
                    </span>
                  </div>

                  <p className="bh-webhook-meta">
                    Received{" "}
                    <time dateTime={event.receivedAt}>
                      {date(event.receivedAt)}
                    </time>
                    {" · "}
                    {event.attempts} processing attempts
                  </p>

                  <div className="bh-webhook-order">
                    {event.order ? (
                      <>
                        <button
                          type="button"
                          className="button secondary small"
                          onClick={() =>
                            openOrder(event.order)
                          }
                        >
                          {event.order.orderNumber}
                          <ArrowUpRight
                            size={16}
                            aria-hidden="true"
                          />
                        </button>

                        <OrderStatus
                          status={event.order.status}
                        />
                      </>
                    ) : (
                      <span>
                        Not linked to a BigasHub payment.
                      </span>
                    )}
                  </div>

                  {event.lastErrorCode && (
                    <p className="bh-webhook-error">
                      Last processing code:{" "}
                      <code>{event.lastErrorCode}</code>
                    </p>
                  )}

                  <details className="bh-webhook-details">
                    <summary>
                      Event and payment details
                    </summary>

                    <dl>
                      <div>
                        <dt>Event ID</dt>
                        <dd><code>{event.id}</code></dd>
                      </div>

                      <div>
                        <dt>Signature checked</dt>
                        <dd>
                          {date(event.signatureVerifiedAt)}
                        </dd>
                      </div>

                      <div>
                        <dt>Processed at</dt>
                        <dd>{date(event.processedAt)}</dd>
                      </div>

                      <div>
                        <dt>Next retry</dt>
                        <dd>{date(event.nextAttemptAt)}</dd>
                      </div>

                      <div>
                        <dt>Worker lease until</dt>
                        <dd>{date(event.lockedUntil)}</dd>
                      </div>

                      <div>
                        <dt>Payment attempt</dt>
                        <dd>
                          {event.payment ? (
                            <code>{event.payment.id}</code>
                          ) : (
                            "Not linked"
                          )}
                        </dd>
                      </div>

                      <div>
                        <dt>Payment state</dt>
                        <dd>
                          {event.payment?.state ||
                            "Not linked"}
                        </dd>
                      </div>

                      <div>
                        <dt>Payment verified at</dt>
                        <dd>
                          {date(event.payment?.verifiedAt)}
                        </dd>
                      </div>
                    </dl>
                  </details>
                </article>
              ))}
            </div>
          )}

          <nav
            className="bh-webhooks-pagination"
            aria-label="Webhook event pages"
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