import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  LogOut,
  Store,
  UserRound,
  WifiOff,
  X,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { NotificationBell } from "./NotificationBell";
import { RicePhotoCredits } from "./RiceArt";
import "../admin-layout.css";

export function StorePreview({ children }) {
  const { user, ready } = useApp();

  if (!ready) {
    return (
      <div className="page-width loading-page" role="status">
        Opening store preview…
      </div>
    );
  }

  return user?.role === "admin"
    ? children
    : <Navigate to="/" replace />;
}

export function AdminLayout({
  brand,
  needRefresh,
  onReload,
  onDismissUpdate,
}) {
  const {
    user,
    online,
    logout,
    notice,
    setNotice,
  } = useApp();

  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const signingOut = useRef(false);

  const workspace =
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  const preview =
    pathname === "/store-preview" ||
    /^\/rice\/[^/]+\/?$/.test(pathname);

  useEffect(() => {
    document.body.classList.add("bh-admin-mode");

    return () => {
      document.body.classList.remove("bh-admin-mode");
    };
  }, []);

  async function signOut() {
    if (signingOut.current || !online) return;

    signingOut.current = true;
    setBusy(true);
    setError("");

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (failure) {
      setError(
        failure.message ||
        "Could not sign out. Please try again.",
      );
    } finally {
      signingOut.current = false;
      setBusy(false);
    }
  }

  if (!workspace && !preview) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="bh-admin-header">
        <div className="page-width bh-admin-bar">
          {brand}

          <nav
            className="bh-admin-nav"
            aria-label="Admin navigation"
          >
            <NavLink to="/admin" end>
              <LayoutDashboard
                size={18}
                aria-hidden="true"
              />
              Workspace
            </NavLink>

            <Link
              to="/store-preview"
              className={preview ? "is-active" : undefined}
            >
              <Store size={18} aria-hidden="true" />
              View store
            </Link>
          </nav>

          <div className="bh-admin-tools">
            <div className="bh-admin-identity">
              <UserRound size={20} aria-hidden="true" />

              <span>
                <strong>
                  {user?.displayName || "Administrator"}
                </strong>
                <small>Administrator</small>
              </span>
            </div>

            <NotificationBell />

            <button
              type="button"
              className="bh-admin-signout"
              aria-label="Sign out"
              disabled={!online || busy}
              onClick={signOut}
            >
              <LogOut size={18} aria-hidden="true" />
              <span>
                {busy ? "Signing out…" : "Sign out"}
              </span>
            </button>
          </div>
        </div>

        {error && (
          <div className="page-width">
            <p className="error-box" role="alert">
              {error}
            </p>
          </div>
        )}
      </header>

      {!online && (
        <div className="offline-banner" role="status">
          <WifiOff size={16} aria-hidden="true" />
          You’re offline. Reconnect to manage the store.
        </div>
      )}

      {preview && (
        <aside
          className="page-width bh-admin-preview"
          aria-label="Store preview notice"
        >
          <div>
            <strong>Store preview</strong>
            <p>
              Review your catalog, prices and pack sizes.
              Use a customer account to place orders.
            </p>
          </div>

          <Link to="/admin">
            Return to workspace
          </Link>
        </aside>
      )}

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="bh-admin-footer">
        <div className="page-width">
          <span>BigasHub · Store administration</span>
          <span>Academic demo · Maya sandbox</span>
        </div>

        {preview && (
          <div className="page-width bh-admin-credits">
            <RicePhotoCredits />
          </div>
        )}
      </footer>

      {notice && (
        <div className="toast" role="status">
          {notice}

          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {needRefresh && (
        <div className="update-prompt" role="status">
          <strong>A new version is ready.</strong>
          <p>Reload to use the latest version.</p>

          <div>
            <button
              className="button small"
              onClick={onReload}
            >
              Reload
            </button>

            <button
              className="button secondary small"
              onClick={onDismissUpdate}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
}