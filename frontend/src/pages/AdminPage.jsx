import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { Package, Scale, ClipboardList, X, ShieldCheck } from "lucide-react";
import { api, kg } from "../api/client";
import { useApp } from "../context/AppContext";
import { EmptyState, ErrorBox } from "../components/Layout";
import { AdminOrdersPanel } from "../components/AdminOrdersPanel";
import { AdminProductsPanel } from "../components/AdminProductsPanel";
import { AdminCouponsPanel } from "../components/AdminCouponsPanel";
import { AdminWorkspace } from "../components/AdminWorkspace";
import { AdminDashboardPanel } from "../components/AdminDashboardPanel";
import { AdminWebhookPanel } from "../components/AdminWebhookPanel";
import { AdminActivityPanel } from "../components/AdminActivityPanel";
export function AdminPage() {
  const { user, ready, online, setNotice } = useApp(),
    [rows, setRows] = useState([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [selected, setSelected] = useState(null),
    [delta, setDelta] = useState(""),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [dialogError, setDialogError] = useState(""),
    dialog = useRef();
  async function load() {
    setLoading(true);
    setError("");
    try {
      const r = await api("/admin/inventory?limit=100");
      setRows(r.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (user?.role === "admin") load();
  }, [user]);
  useEffect(() => {
    if (selected) {
      setDelta("");
      setReason("");
      setDialogError("");
      dialog.current?.showModal();
    }
  }, [selected]);
  if (!ready)
    return (
      <div className="page-width loading-page">Opening store inventory…</div>
    );
  if (!user) return <Navigate to="/login?next=/admin" replace />;
  if (user.role !== "admin")
    return (
      <EmptyState icon={ShieldCheck} title="This is the store’s workspace.">
        An administrator account is required to manage inventory.
      </EmptyState>
    );
  async function submit(e) {
    e.preventDefault();
    const n = Number(delta);
    if (!Number.isInteger(n) || !n) {
      setDialogError("Enter a non-zero whole number of kilograms.");
      return;
    }
    setBusy(true);
    setDialogError("");
    try {
      await api("/admin/stock-adjustments", {
        method: "POST",
        body: { productId: selected.productId, deltaGrams: n * 1000, reason },
      });
      dialog.current.close();
      setSelected(null);
      setNotice("Stock adjustment recorded.");
      await load();
    } catch (e) {
      setDialogError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const total = rows.reduce((n, r) => n + r.onHandGrams, 0),
    reserved = rows.reduce((n, r) => n + r.reservedGrams, 0);
  return (
    <div className="page-width admin-page">
      <span className="eyebrow muted">THE STORE WORKSPACE</span>
      <h1>Store workspace</h1>
      <p className="page-intro">
        Manage your catalog, stock, orders and promotions in one place.
      </p>
      <div className="stat-grid">
        <div>
          <Package />
          <span>
            Rice products<strong>{rows.length}</strong>
          </span>
        </div>
        <div>
          <Scale />
          <span>
            Rice on hand<strong>{kg(total)}</strong>
          </span>
        </div>
        <div>
          <ClipboardList />
          <span>
            Reserved rice<strong>{kg(reserved)}</strong>
          </span>
        </div>
      </div>
      <ErrorBox error={error} />
                  <AdminWorkspace>
        <AdminProductsPanel onChanged={load} />
        <AdminCouponsPanel />
        <AdminOrdersPanel />
        <div className="inventory-panel">
        <div className="inventory-heading">
          <h2>Rice inventory</h2>
          <span>Every adjustment keeps an audit record.</span>
        </div>
        {loading ? (
          <p className="panel-loading">Loading rice inventory…</p>
        ) : (
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Rice product</th>
                <th>On hand</th>
                <th>Reserved</th>
                <th>Available</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.productId}>
                  <td data-label="Rice product">
                    <strong>{r.productName}</strong>
                  </td>
                  <td data-label="On hand">{kg(r.onHandGrams)}</td>
                  <td data-label="Reserved">{kg(r.reservedGrams)}</td>
                  <td data-label="Available">
                    <span
                      className={
                        r.availableGrams < 25000 ? "stock-low" : "stock-ok"
                      }
                    >
                      {kg(r.availableGrams)}
                    </span>
                  </td>
                  <td>
                    <button
                      className="button secondary small"
                      disabled={!online}
                      onClick={() => setSelected(r)}
                    >
                      Adjust stock
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        </div>
        <AdminDashboardPanel />
        <AdminWebhookPanel />
<AdminActivityPanel />
      </AdminWorkspace>

      <dialog
        ref={dialog}
        className="stock-dialog"
        onClose={() => setSelected(null)}
        aria-labelledby="stock-dialog-title"
      >
        <form onSubmit={submit}>
          <div className="dialog-heading">
            <h2 id="stock-dialog-title">Adjust stock</h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Close stock adjustment"
              onClick={() => dialog.current.close()}
            >
              <X size={21} />
            </button>
          </div>
          <p>{selected?.productName}</p>
          <ErrorBox error={dialogError} />
          <label>
            Adjustment in kilograms
            <input
              type="number"
              step="1"
              min="-1000000"
              max="1000000"
              value={delta}
              required
              onChange={(e) => setDelta(e.target.value)}
              autoFocus
            />
            <small>Positive adds rice. Negative removes rice.</small>
          </label>
          <label>
            Reason
            <textarea
              required
              minLength="3"
              maxLength="500"
              rows="3"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="For example: new stock received"
            />
          </label>
          <button className="button full" disabled={busy || !online}>
            {busy ? "Recording…" : "Record adjustment"}
          </button>
        </form>
      </dialog>
    </div>
  );
}
