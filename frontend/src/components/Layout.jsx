import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Search,
  ShoppingBag,
  UserRound,
  Store,
  Package,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { useApp } from "../context/AppContext";
import { RicePhotoCredits } from "./RiceArt";
import { NotificationBell } from "./NotificationBell";

function Brand() {
  return (
    <Link
      className="bh-brand"
      to="/"
      aria-label="BigasHub home"
    >
      <svg
        viewBox="0 0 40 40"
        width="40"
        height="40"
        fill="none"
        aria-hidden="true"
      >
        <rect
          width="40"
          height="40"
          rx="6"
          fill="currentColor"
        />

        <path
          d="M12 28h16M14 23l12-12M12 17c-2-5 3-8 6-4s-2 8-6 4Zm10 10c-4-3-1-8 3-6s3 8-3 6Z"
          stroke="#F2C14E"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>

      <span>
        BigasHub<b>.</b>
        <small>THE RICE STORE</small>
      </span>
    </Link>
  );
}

export function Layout() {
  const {
    user,
    cart,
    notice,
    setNotice,
    online,
  } = useApp();

  const location = useLocation();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");

  const count =
    cart?.items?.reduce(
      (total, item) => total + item.quantity,
      0,
    ) || 0;

  const account = user ? "/account" : "/login";

  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    setSearch(
      new URLSearchParams(location.search).get(
        "search",
      ) || "",
    );
  }, [location.search]);

  useEffect(() => {
    document.title = "BigasHub · The rice store";

    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(
        location.hash.slice(1),
      );

      if (location.hash && target) {
        target.scrollIntoView();
      } else {
        window.scrollTo(0, 0);
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  function findRice(event) {
    event.preventDefault();

    const query = new URLSearchParams();

    if (search.trim()) {
      query.set("search", search.trim());
    }

    navigate("/?" + query + "#rice-catalog");
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <div className="bh-utility">
        <div className="page-width">
          <span>
            BY THE KILO. BY THE SACK. YOUR CHOICE.
          </span>

          <span>Maya sandbox · Demo store</span>
        </div>
      </div>

      <header className="bh-header">
        <div className="page-width bh-header-row">
          <Brand />

          <form
            className="bh-search"
            role="search"
            onSubmit={findRice}
          >
            <label
              className="sr-only"
              htmlFor="bh-search"
            >
              Search rice products
            </label>

            <input
              id="bh-search"
              type="search"
              placeholder="Search rice, varieties or brands"
              maxLength={100}
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

            <button
              type="submit"
              aria-label="Search rice"
            >
              <Search size={21} />
            </button>
          </form>

          <div className="bh-actions">
            <Link
              to={account}
              className="bh-account"
            >
              <UserRound size={22} />

              <span>
                <small>
                  {user
                    ? "Welcome back"
                    : "Your account"}
                </small>

                <strong>
                  {user?.displayName || "Sign in"}
                </strong>
              </span>
            </Link>

            <Link
              to="/cart"
              className="bh-cart"
              aria-label={`Cart, ${count} packs`}
            >
              <ShoppingBag size={22} />
              <span>Cart</span>
              <b>{count}</b>
            </Link>
                      <NotificationBell />
          </div>
        </div>
        <nav className="bh-nav" aria-label="Main navigation">
          <div className="page-width">
            <NavLink to="/" end>
              <Store size={17} />
              Shop rice
            </NavLink>

            <Link to="/?bulk=true#rice-catalog">
              Bulk buying
            </Link>

            <NavLink to="/rice-assistant">
              <Sparkles size={17} />
              Rice finder
            </NavLink>

            <NavLink to="/orders">
              My orders
            </NavLink>

            {user?.role === "admin" && (
              <NavLink to="/admin">
                Store admin
              </NavLink>
            )}

            <Link
              to="/#how-it-works"
              className="bh-nav-help"
            >
              How to order
            </Link>
          </div>
        </nav>
      </header>

      {!online && (
        <div
          className="offline-banner"
          role="status"
        >
          <WifiOff size={16} />
          You’re offline. Saved catalog information
          may be out of date.
        </div>
      )}

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="bh-footer">
        <div className="page-width bh-footer-row">
          <div>
            <Brand />

            <p>
              Rice for the week. Rice for the whole
              table.
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <Link to="/">Shop rice</Link>
            <Link to="/rice-assistant">
              Find my rice
            </Link>
            <Link to="/orders">Track orders</Link>
          </nav>

          <p className="bh-demo-note">
            Academic demo. Sample prices and repack
            sizes.
            <br />
            Maya payments use the sandbox
            environment.
          </p>
        </div>

        <div className="page-width bh-credits">
          <RicePhotoCredits />
        </div>
      </footer>

      <nav
        className="bh-mobile-nav"
        aria-label="Mobile navigation"
      >
        {[
          ["/", Store, "Shop"],
          [
            "/rice-assistant",
            Sparkles,
            "Rice finder",
          ],
          ["/orders", Package, "Orders"],
          [
            "/cart",
            ShoppingBag,
            `Cart${count ? ` (${count})` : ""}`,
          ],
          [account, UserRound, "Account"],
        ].map(([to, Icon, label]) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {notice && (
        <div className="toast" role="status">
          {notice}

          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {(needRefresh || offlineReady) && (
        <div
          className="update-prompt"
          role="status"
        >
          <strong>
            {needRefresh
              ? "A new version is ready."
              : "Catalog saved for offline browsing."}
          </strong>

          <p>
            {needRefresh
              ? "Reload to use the latest version."
              : "Ordering and payments require a connection."}
          </p>

          <div>
            {needRefresh && (
              <button
                className="button small"
                onClick={() =>
                  updateServiceWorker(true)
                }
              >
                Reload
              </button>
            )}

            <button
              className="button secondary small"
              onClick={() => {
                setNeedRefresh(false);
                setOfflineReady(false);
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function EmptyState({
  icon: Icon = ShoppingBag,
  title,
  children,
  link = "/",
  label = "Browse rice",
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={32} />
      </span>

      <h1>{title}</h1>
      <p>{children}</p>

      {link && (
        <Link className="button" to={link}>
          {label}
        </Link>
      )}
    </div>
  );
}

export function ErrorBox({ error }) {
  return error ? (
    <div className="error-box" role="alert">
      {error}
    </div>
  ) : null;
}