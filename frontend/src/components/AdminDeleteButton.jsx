import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { api } from "../api/client";
import { useApp } from "../context/AppContext";
import "../admin-delete.css";

export function AdminDeleteButton({
  kind,
  item,
  disabled,
  onBusy,
  onError,
  onDeleted,
}) {
  const { user, online, setNotice } = useApp();

  const [deleting, setDeleting] = useState(false);
  const running = useRef(false);

  const label =
    kind === "products" ? item.name : item.code;

  async function remove() {
    if (
      running.current ||
      disabled ||
      !online ||
      user?.role !== "admin"
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Permanently delete "${label}"? ` +
      "Only unused records can be deleted. " +
      "This cannot be undone.",
    );

    if (!confirmed) return;

    running.current = true;
    setDeleting(true);
    onBusy(true);
    onError("");

    try {
      await api(
        `/admin/${kind}/${encodeURIComponent(item.id)}`,
        {
          method: "DELETE",
          body:
            kind === "products"
              ? { expectedVersion: item.version }
              : { expectedRevision: item.revision },
        },
      );

      setNotice(
        `${kind === "products" ? "Rice product" : "Coupon"} deleted.`,
      );

      onDeleted();
    } catch (error) {
      onError(error.message);
    } finally {
      running.current = false;
      setDeleting(false);
      onBusy(false);
    }
  }

  return (
    <button
      type="button"
      className="button secondary small bh-admin-delete"
      disabled={
        disabled ||
        deleting ||
        !online ||
        user?.role !== "admin"
      }
      aria-label={`Delete ${
        kind === "products" ? "product" : "coupon"
      } ${label}`}
      onClick={remove}
    >
      <Trash2 size={15} aria-hidden="true" />
      {deleting ? "Deleting…" : "Delete"}
    </button>
  );
}