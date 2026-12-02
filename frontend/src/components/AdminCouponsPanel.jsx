import { useEffect, useRef, useState } from "react";
import { Plus, Pencil, X } from "lucide-react";

import { api, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { ErrorBox } from "./Layout";
import { AdminDeleteButton } from "./AdminDeleteButton";

import "../admin-products.css";
import "../admin-coupons.css";

const localTime = (value) => {
  const date = new Date(value);

  return new Date(
    date.getTime() - date.getTimezoneOffset() * 60000,
  ).toISOString().slice(0, 16);
};

const dateText = (value) =>
  new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

const scaled = (value) => {
  const match = value.match(/^(\d+)(?:\.(\d{1,2}))?$/);

  return match
    ? Number(match[1]) * 100 +
        Number((match[2] || "").padEnd(2, "0"))
    : NaN;
};

const blank = () => ({
  code: "",
  type: "percentage",
  amount: "5.00",
  minimum: "0.00",
  startsAt: localTime(Date.now()),
  expiresAt: localTime(Date.now() + 7 * 86400000),
  totalLimit: "100",
  perCustomerLimit: "1",
  active: true,
});

export function AdminCouponsPanel() {
  const { user, online, setNotice } = useApp();

  const [query, setQuery] = useState({
    search: "",
    active: "",
    page: 1,
  });

  const [search, setSearch] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(null);
  const [editorError, setEditorError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  const submitting = useRef(false);
  const firstInput = useRef(null);

  useEffect(() => {
    if (!online || user?.role !== "admin") return;

    const controller = new AbortController();
    let disposed = false;

    const params = new URLSearchParams({
      page: String(query.page),
      limit: "10",
    });

    if (query.search) params.set("search", query.search);
    if (query.active) params.set("active", query.active);

    setLoading(true);
    setError("");

    api("/admin/coupons?" + params, {
      signal: controller.signal,
    })
      .then((response) => {
        if (disposed) return;

        const pages = Math.max(
          1,
          Math.ceil(response.meta.total / response.meta.limit),
        );

        if (query.page > pages) {
          setQuery((current) => ({
            ...current,
            page: pages,
          }));
          return;
        }

        setResult(response);
      })
      .catch((error) => {
        if (!disposed && error.name !== "AbortError") {
          setError(error.message);
          setResult(null);
        }
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [query, revision, online, user?.id, user?.role]);

  useEffect(() => {
    if (editor) firstInput.current?.focus();
  }, [editor?.id, Boolean(editor)]);

  function open(coupon) {
    setEditorError("");

    setEditor(coupon ? {
      id: coupon.id,
      expectedRevision: coupon.revision,
      code: coupon.code,
      type: coupon.type,
      amount: (coupon.value / 100).toFixed(2),
      minimum: (coupon.minSpendCentavos / 100).toFixed(2),
      startsAt: localTime(coupon.startsAt),
      expiresAt: localTime(coupon.expiresAt),
      totalLimit: String(coupon.totalLimit),
      perCustomerLimit: String(coupon.perCustomerLimit),
      active: coupon.active,
    } : blank());
  }

  function update(event) {
    const { name, value, type, checked } = event.target;

    setEditor((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function save(event) {
    event.preventDefault();

    if (submitting.current || !online || !editor) return;

    const value = scaled(editor.amount);
    const minimum = scaled(editor.minimum);

    if (
      !Number.isSafeInteger(value) ||
      value < 1 ||
      value > (
        editor.type === "percentage" ? 10000 : 100000000
      ) ||
      !Number.isSafeInteger(minimum) ||
      minimum < 0 ||
      minimum > 100000000
    ) {
      setEditorError(
        "Check the discount and minimum spend. Use at most two decimal places; percentage discounts cannot exceed 100%.",
      );
      return;
    }

    const starts = new Date(editor.startsAt);
    const expires = new Date(editor.expiresAt);

    if (
      !Number.isFinite(starts.getTime()) ||
      !Number.isFinite(expires.getTime()) ||
      expires <= starts
    ) {
      setEditorError(
        "Choose valid dates with expiry after the start time.",
      );
      return;
    }

    submitting.current = true;
    setBusy(true);
    setEditorError("");

    try {
      await api(
        "/admin/coupons" +
          (editor.id ? "/" + editor.id : ""),
        {
          method: editor.id ? "PUT" : "POST",
          body: {
            code: editor.code.trim(),
            type: editor.type,
            value,
            minSpendCentavos: minimum,
            startsAt: starts.toISOString(),
            expiresAt: expires.toISOString(),
            totalLimit: Number(editor.totalLimit),
            perCustomerLimit: Number(editor.perCustomerLimit),
            active: editor.active,
            ...(editor.id
              ? { expectedRevision: editor.expectedRevision }
              : {}),
          },
        },
      );

      setNotice(
        editor.id
          ? "Coupon updated."
          : "Coupon created. Customers can enter its code at checkout.",
      );

      setEditor(null);
      setSearch("");

      setQuery({
        search: "",
        active: "",
        page: 1,
      });

      setRevision((value) => value + 1);
    } catch (error) {
      setEditorError(
        error.details?.length
          ? error.details
              .map((issue) => issue.message)
              .join(" ")
          : error.message,
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const pages = Math.max(
    1,
    Math.ceil((result?.meta.total || 0) / 10),
  );

  return (
    <section
      className="bh-products-panel bh-coupons-panel"
      aria-labelledby="coupons-title"
    >
      <header className="bh-products-heading">
        <div>
          <span className="bh-products-kicker">
            PROMOTIONS
          </span>
          <h2 id="coupons-title">Discount coupons</h2>
          <p>
            Manage checkout discounts and track paid and
            reserved uses.
          </p>
        </div>

        <div className="bh-products-actions">
          <button
            className="button secondary small"
            disabled={
              !online || loading || busy || Boolean(editor)
            }
            onClick={() =>
              setRevision((value) => value + 1)
            }
          >
            Refresh coupons
          </button>

          <button
            className="button small"
            disabled={
              !online || loading || busy || Boolean(editor)
            }
            onClick={() => open()}
          >
            <Plus size={17} aria-hidden="true" />
            Add coupon
          </button>
        </div>
      </header>

      {!online && (
        <p className="checkout-info" role="status">
          Reconnect to load or change coupons.
        </p>
      )}

      <ErrorBox error={error} />

      {editor && (
        <section
          className="bh-products-editor"
          aria-labelledby="coupon-editor-title"
        >
          <div className="bh-products-editor-heading">
            <h3 id="coupon-editor-title">
              {editor.id ? "Edit coupon" : "Add coupon"}
            </h3>

            <button
              type="button"
              className="icon-button"
              aria-label="Close coupon editor"
              disabled={busy}
              onClick={() => setEditor(null)}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <ErrorBox error={editorError} />

          <form onSubmit={save} aria-busy={busy}>
            <fieldset disabled={busy || !online}>
              <legend className="sr-only">
                Coupon details
              </legend>

              <div className="bh-products-fields">
                <label>
                  Coupon code
                  <input
                    ref={!editor.id ? firstInput : undefined}
                    name="code"
                    required
                    minLength={3}
                    maxLength={40}
                    pattern="[A-Za-z0-9][A-Za-z0-9_-]+"
                    disabled={Boolean(editor.id)}
                    value={editor.code}
                    onChange={update}
                    placeholder="RICE5"
                  />

                  {editor.id && (
                    <small>
                      Codes stay fixed to preserve order history.
                    </small>
                  )}
                </label>

                <label>
                  Discount type
                  <select
                    ref={editor.id ? firstInput : undefined}
                    name="type"
                    value={editor.type}
                    onChange={(event) =>
                      setEditor((current) => ({
                        ...current,
                        type: event.target.value,
                        amount: "",
                      }))
                    }
                  >
                    <option value="percentage">
                      Percentage (%)
                    </option>
                    <option value="fixed">
                      Fixed amount (₱)
                    </option>
                  </select>
                </label>

                <label>
                  {editor.type === "percentage"
                    ? "Discount (%)"
                    : "Discount (₱)"}

                  <input
                    name="amount"
                    required
                    inputMode="decimal"
                    pattern="[0-9]+([.][0-9]{1,2})?"
                    value={editor.amount}
                    onChange={update}
                  />
                </label>

                <label>
                  Minimum rice spend (₱)
                  <input
                    name="minimum"
                    required
                    inputMode="decimal"
                    pattern="[0-9]+([.][0-9]{1,2})?"
                    value={editor.minimum}
                    onChange={update}
                  />
                </label>

                <label>
                  Starts at
                  <input
                    name="startsAt"
                    type="datetime-local"
                    required
                    value={editor.startsAt}
                    onChange={update}
                  />
                </label>

                <label>
                  Expires at
                  <input
                    name="expiresAt"
                    type="datetime-local"
                    required
                    value={editor.expiresAt}
                    onChange={update}
                  />
                </label>

                <label>
                  Total usage limit
                  <input
                    name="totalLimit"
                    type="number"
                    min={1}
                    max={1000000}
                    step={1}
                    required
                    value={editor.totalLimit}
                    onChange={update}
                  />
                </label>

                <label>
                  Uses per customer
                  <input
                    name="perCustomerLimit"
                    type="number"
                    min={1}
                    max={1000000}
                    step={1}
                    required
                    value={editor.perCustomerLimit}
                    onChange={update}
                  />
                </label>
              </div>

              <label className="bh-products-active">
                <input
                  type="checkbox"
                  name="active"
                  checked={editor.active}
                  onChange={update}
                />
                Coupon enabled
              </label>

              <p className="bh-products-help">
                Dates use your device’s local time.
                Discounts and minimum spend apply to rice
                after bulk savings; delivery is excluded.
                Existing orders keep their saved discount.
              </p>

              <div className="bh-products-save">
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setEditor(null)}
                >
                  Cancel
                </button>

                <button className="button" type="submit">
                  {busy
                    ? "Saving…"
                    : editor.id
                      ? "Save coupon"
                      : "Create coupon"}
                </button>
              </div>
            </fieldset>
          </form>
        </section>
      )}

      <form
        className="bh-products-filters"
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
          Coupon code
          <input
            type="search"
            maxLength={40}
            value={search}
            disabled={!online || busy}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search codes"
          />
        </label>

        <label>
          Enabled setting
          <select
            value={query.active}
            disabled={!online || busy}
            onChange={(event) =>
              setQuery((current) => ({
                ...current,
                active: event.target.value,
                page: 1,
              }))
            }
          >
            <option value="">All coupons</option>
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </select>
        </label>

        <button
          className="button secondary"
          disabled={!online || busy}
        >
          Search
        </button>
      </form>

      {!online ? null : loading ? (
        <p className="bh-products-message" role="status">
          Loading coupons…
        </p>
      ) : !result ? (
        <p className="bh-products-message">
          Could not load coupons. Use Refresh coupons to retry.
        </p>
      ) : !result.data.length ? (
        <p className="bh-products-message">
          No coupons match this search.
        </p>
      ) : (
        <div className="bh-products-list">
          {result.data.map((coupon) => (
            <article
              className="bh-coupons-row"
              key={coupon.id}
            >
              <div>
                <strong className="bh-coupons-code">
                  {coupon.code}
                </strong>

                <span>
                  {coupon.type === "percentage"
                    ? (coupon.value / 100).toFixed(2) + "% off"
                    : money(coupon.value) + " off"}
                  {" · Min. "}
                  {money(coupon.minSpendCentavos)}
                </span>

                <small>
                  {dateText(coupon.startsAt)}
                  {" → "}
                  {dateText(coupon.expiresAt)}
                </small>
              </div>

              <div className="bh-coupons-usage">
                <strong>
                  {coupon.remainingUses} of{" "}
                  {coupon.totalLimit} uses left
                </strong>

                <span>
                  {coupon.committedUses} paid ·{" "}
                  {coupon.reservedUses} reserved
                </span>

                <small>
                  {coupon.perCustomerLimit} use(s) per customer
                </small>
              </div>

              <span
                className={
                  "bh-coupons-status is-" + coupon.status
                }
              >
                {coupon.status}
              </span>

<div className="bh-record-actions">
  <AdminDeleteButton
    kind="coupons"
    item={coupon}
    disabled={!online || busy || Boolean(editor)}
    onBusy={setBusy}
    onError={setError}
    onDeleted={() => {
      setRevision((value) => value + 1);
    }}
  />

  <button
    type="button"
    className="button secondary small"
    disabled={!online || busy || Boolean(editor)}
    onClick={() => open(coupon)}
    aria-label={"Edit coupon " + coupon.code}
  >
    <Pencil size={15} aria-hidden="true" />
    Edit
  </button>
</div>
            </article>
          ))}
        </div>
      )}

      {online && result && !loading && (
        <nav
          className="bh-products-pagination"
          aria-label="Coupon pages"
        >
          <span>
            {result.meta.total} coupons · Page{" "}
            {query.page} of {pages}
          </span>

          <div>
            <button
              className="button secondary small"
              disabled={busy || query.page <= 1}
              onClick={() =>
                setQuery((current) => ({
                  ...current,
                  page: current.page - 1,
                }))
              }
            >
              Previous
            </button>

            <button
              className="button secondary small"
              disabled={busy || query.page >= pages}
              onClick={() =>
                setQuery((current) => ({
                  ...current,
                  page: current.page + 1,
                }))
              }
            >
              Next
            </button>
          </div>
        </nav>
      )}
    </section>
  );
}