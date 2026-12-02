import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import {
  Bell,
  CheckCheck,
  RefreshCw,
  X,
} from "lucide-react";

import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import { useApp } from "../context/AppContext";
import { api } from "../api/client";

import "../notifications.css";

const time = (value) =>
  new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  }).format(new Date(value));

export function NotificationBell() {
  const { user, online } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const panelId = useId();

  const root = useRef(null);
  const trigger = useRef(null);
  const panel = useRef(null);
  const reader = useRef(null);
  const writer = useRef(null);
  const mutating = useRef(false);
  const generation = useRef(0);
  const mounted = useRef(true);

  const ownerKey = user
    ? `${user.id}:${user.role}`
    : "";

  const owner = useRef(ownerKey);
  owner.current = ownerKey;

  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setOpen(false);
    setPage(1);
    setSnapshot(null);
    setError("");
    setSaveError("");
    setSaving(false);

    mutating.current = false;
    writer.current?.abort();

    return () => {
      writer.current?.abort();
      generation.current++;
    };
  }, [ownerKey]);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      writer.current?.abort();
    };
  }, []);

  useEffect(() => {
    setOpen(false);
    setPage(1);
  }, [location.pathname, location.search]);

  useEffect(() => {
    setSnapshot(null);
    setError("");

    if (!ownerKey || !online) {
      setLoading(false);
      return;
    }

    let disposed = false;
    let timer;

    async function load(quiet = false) {
      if (reader.current || mutating.current) return;

      const controller = new AbortController();
      reader.current = controller;

      const current = ++generation.current;

      timer = setTimeout(
        () => controller.abort(),
        20000,
      );

      if (!quiet) setLoading(true);

      try {
        const result = await api(
          `/notifications?page=${page}&limit=10`,
          { signal: controller.signal },
        );

        if (
          disposed ||
          owner.current !== ownerKey ||
          current !== generation.current
        ) {
          return;
        }

        const pages = Math.max(
          1,
          Math.ceil(
            result.meta.total / result.meta.limit,
          ),
        );

        if (page > pages) {
          setPage(pages);
          return;
        }

        setSnapshot({
          ownerKey,
          page,
          result,
        });

        setError("");
      } catch (failure) {
        if (
          !disposed &&
          owner.current === ownerKey &&
          current === generation.current
        ) {
          setError(
            failure.name === "AbortError"
              ? "Notifications took too long to load. Try refreshing."
              : failure.message,
          );
        }
      } finally {
        clearTimeout(timer);

        if (reader.current === controller) {
          reader.current = null;
        }

        if (
          !disposed &&
          current === generation.current
        ) {
          setLoading(false);
        }
      }
    }

    load();

    const refresh = () => {
      if (document.visibilityState === "visible") {
        load(true);
      }
    };

    const interval = setInterval(refresh, 15000);

    document.addEventListener(
      "visibilitychange",
      refresh,
    );

    window.addEventListener("focus", refresh);

    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(interval);

      reader.current?.abort();
      reader.current = null;
      generation.current++;

      document.removeEventListener(
        "visibilitychange",
        refresh,
      );

      window.removeEventListener("focus", refresh);
    };
  }, [ownerKey, online, page, revision]);

  function close(restoreFocus = false) {
    setOpen(false);
    setPage(1);

    if (restoreFocus) {
      trigger.current?.focus();
    }
  }

  useEffect(() => {
    if (!open) return;

    panel.current?.focus();

    const outside = (event) => {
      if (!root.current?.contains(event.target)) {
        close();
      }
    };

    const escape = (event) => {
      if (event.key === "Escape") {
        close(true);
      }
    };

document.addEventListener("pointerdown", outside);
document.addEventListener("focusin", outside);

    document.addEventListener(
      "keydown",
      escape,
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        outside,
      );

      document.removeEventListener(
        "focusin",
        outside,
      );

      document.removeEventListener(
        "keydown",
        escape,
      );
    };
  }, [open]);

  async function markRead(id = null) {
    if (
      !online ||
      !ownerKey ||
      mutating.current
    ) {
      return;
    }

    const identity = ownerKey;
    const controller = new AbortController();

    writer.current = controller;
    mutating.current = true;

    reader.current?.abort();
    reader.current = null;
    generation.current++;

    setSaving(true);
    setLoading(false);
    setError("");
    setSaveError("");

    const timer = setTimeout(
      () => controller.abort(),
      30000,
    );

    try {
      const path = id
        ? `/notifications/${id}/read`
        : "/notifications/read-all";

      const result = await api(path, {
        method: "PATCH",
        signal: controller.signal,
      });

      if (
        !mounted.current ||
        owner.current !== identity
      ) {
        return;
      }

      setSnapshot((previous) =>
        previous?.ownerKey !== identity
          ? previous
          : {
              ...previous,
              result: {
                ...previous.result,
                data: {
                  ...previous.result.data,
                  unreadCount:
                    result.data.unreadCount,

                  items:
                    previous.result.data.items.map(
                      (item) =>
                        id && item.id !== id
                          ? item
                          : {
                              ...item,
                              readAt:
                                item.readAt ||
                                result.data.readAt ||
                                new Date().toISOString(),
                            },
                    ),
                },
              },
            },
      );
    } catch (failure) {
      if (
        mounted.current &&
        owner.current === identity
      ) {
        setSaveError(
          failure.name === "AbortError"
            ? "Could not save the read status. Please try again."
            : failure.message,
        );
      }
    } finally {
      clearTimeout(timer);

      if (writer.current === controller) {
        writer.current = null;
      }

      if (
        mounted.current &&
        owner.current === identity
      ) {
        mutating.current = false;
        setSaving(false);
        setRevision((value) => value + 1);
      }
    }
  }

  if (!user) return null;

  const result =
    online &&
    snapshot?.ownerKey === ownerKey &&
    snapshot.page === page
      ? snapshot.result
      : null;

  const unread = result?.data.unreadCount;

  const pages = result
    ? Math.max(
        1,
        Math.ceil(
          result.meta.total / result.meta.limit,
        ),
      )
    : 1;

  return (
    <div className="bh-notifications" ref={root}>
      <button
        type="button"
        className="bh-notifications-trigger"
        ref={trigger}
        aria-label={
          unread === undefined
            ? "Notifications"
            : `Notifications, ${unread} unread`
        }
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() =>
          open ? close() : setOpen(true)
        }
      >
        <Bell size={22} aria-hidden="true" />

        {unread > 0 && (
          <b aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </b>
        )}
      </button>

      {open && (
        <section
          className="bh-notifications-panel"
          id={panelId}
          ref={panel}
          role="region"
          aria-labelledby={`${panelId}-title`}
          tabIndex={-1}
        >
          <div className="bh-notifications-heading">
            <div>
              <h2 id={`${panelId}-title`}>
                Notifications
              </h2>
              <p>
                Order updates · Philippine time
              </p>
            </div>

            <button
              type="button"
              className="icon-button"
              aria-label="Close notifications"
              onClick={() => close(true)}
            >
              <X size={19} />
            </button>
          </div>

          <div className="bh-notifications-tools">
            <button
              type="button"
              disabled={
                !online ||
                saving ||
                loading ||
                !unread
              }
              onClick={() => markRead()}
            >
              <CheckCheck size={15} />
              Mark all read
            </button>

            <button
              type="button"
              disabled={
                !online ||
                saving ||
                loading
              }
              onClick={() =>
                setRevision((value) => value + 1)
              }
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          {!online && (
            <p
              className="bh-notifications-message"
              role="status"
            >
              Reconnect to view current notifications.
            </p>
          )}

          {(saveError || error) && (
            <p
              className="bh-notifications-message is-error"
              role="alert"
            >
              {saveError || error}
            </p>
          )}

          {online && loading && !result && (
            <p
              className="bh-notifications-message"
              role="status"
            >
              Loading notifications…
            </p>
          )}

          {result && (
            <>
              {!result.data.items.length ? (
                <p className="bh-notifications-message">
                  No notifications yet. New order
                  updates will appear here.
                </p>
              ) : (
                <ul className="bh-notifications-list">
                  {result.data.items.map((item) => (
                    <li
                      key={item.id}
                      className={
                        item.readAt ? "" : "is-unread"
                      }
                    >
                      <button
                        type="button"
                        className="bh-notification-open"
                        disabled={!online || saving}
                        onClick={() => {
                          if (!item.readAt) {
                            void markRead(item.id);
                          }

                          close();
                          navigate(item.href);
                        }}
                      >
                        <strong>
                          {item.title}

                          {!item.readAt && (
                            <span className="sr-only">
                              {" — unread"}
                            </span>
                          )}
                        </strong>

                        <span>{item.message}</span>

                        <time
                          dateTime={item.createdAt}
                        >
                          {time(item.createdAt)}
                        </time>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <nav
                className="bh-notifications-pages"
                aria-label="Notification pages"
              >
                <button
                  type="button"
                  disabled={
                    saving ||
                    loading ||
                    page <= 1
                  }
                  onClick={() =>
                    setPage((value) => value - 1)
                  }
                >
                  Previous
                </button>

                <span>
                  {page} / {pages}
                </span>

                <button
                  type="button"
                  disabled={
                    saving ||
                    loading ||
                    page >= pages
                  }
                  onClick={() =>
                    setPage((value) => value + 1)
                  }
                >
                  Older
                </button>
              </nav>
            </>
          )}

          <p className="bh-notifications-footnote">
            Updates refresh about every 15 seconds
            while this tab is visible.
          </p>
        </section>
      )}
    </div>
  );
}