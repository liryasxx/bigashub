import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserRound,
} from "lucide-react";

import { api, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { ErrorBox } from "../components/Layout";
import {
  OrderStatus,
  orderDate,
} from "../components/OrderSummary";

import "../account.css";

function accountInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => Array.from(part)[0] || "")
      .join("")
      .toUpperCase() || "BH"
  );
}

export function AuthPage({ register = false }) {
  const { authenticate, user, ready, online } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const raw = params.get("next") || "/account";
  const next =
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    !/[\\\u0000-\u0020]/.test(raw) &&
    !/^\/(login|register)([/?#]|$)/.test(raw)
      ? raw
      : "/account";

  const [form, setForm] = useState({
    displayName: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const submitting = useRef(false);
  const suffix = "?next=" + encodeURIComponent(next);

  function update(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function submit(event) {
    event.preventDefault();

    if (submitting.current || !online) return;

    submitting.current = true;
    setBusy(true);
    setError("");

    try {
      const credentials = {
        email: form.email.trim(),
        password: form.password,
      };

      await authenticate(
        register ? "register" : "login",
        register
          ? {
              ...credentials,
              displayName: form.displayName.trim(),
            }
          : credentials,
      );

      navigate(next, { replace: true });
    } catch (error) {
      setError(error.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="page-width loading-page" role="status">
        Opening your account…
      </div>
    );
  }

  if (user) return <Navigate to={next} replace />;

  return (
    <div className="page-width bh-access-page">
      <Link className="bh-access-back" to="/">
        ← Back to the store
      </Link>

      <div className="bh-access-frame">
        <section
          className="bh-access-form-panel"
          aria-labelledby="access-title"
        >
          <span className="bh-access-kicker">
            BIGASHUB ACCOUNT
          </span>

          <nav
            className="bh-access-tabs"
            aria-label="Account access"
          >
            <Link
              to={"/login" + suffix}
              aria-current={!register ? "page" : undefined}
            >
              Sign in
            </Link>

            <Link
              to={"/register" + suffix}
              aria-current={register ? "page" : undefined}
            >
              Create account
            </Link>
          </nav>

          <h1 id="access-title">
            {register ? "Create your account" : "Welcome back"}
          </h1>

          <p className="bh-access-intro">
            {register
              ? "One account for your rice orders and everyday essentials."
              : "Sign in to manage your orders and continue shopping."}
          </p>

          <ErrorBox error={error} />

          {!online && (
            <p className="bh-access-note" role="status">
              Reconnect to sign in or create an account.
            </p>
          )}

          <form onSubmit={submit} aria-busy={busy}>
            <fieldset disabled={busy || !online}>
              <legend className="sr-only">
                {register
                  ? "Registration details"
                  : "Sign-in details"}
              </legend>

              {register && (
                <label htmlFor="access-name">
                  Full name

                  <input
                    id="access-name"
                    name="displayName"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={100}
                    value={form.displayName}
                    onChange={update}
                  />
                </label>
              )}

              <label htmlFor="access-email">
                Email address

                <input
                  id="access-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  maxLength={254}
                  value={form.email}
                  onChange={update}
                />
              </label>

              <label htmlFor="access-password">
                Password
              </label>

              <div className="bh-access-password">
                <input
                  id="access-password"
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete={
                    register
                      ? "new-password"
                      : "current-password"
                  }
                  required
                  minLength={register ? 12 : 1}
                  maxLength={72}
                  aria-describedby={
                    register
                      ? "access-password-help"
                      : undefined
                  }
                  value={form.password}
                  onChange={update}
                />

                <button
                  type="button"
                  onClick={() => setShow((value) => !value)}
                  aria-label={
                    show ? "Hide password" : "Show password"
                  }
                  aria-pressed={show}
                >
                  {show ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>

              {register && (
                <p
                  className="bh-access-help"
                  id="access-password-help"
                >
                  Use at least 12 characters.
                </p>
              )}

              <button
                className="button full bh-access-submit"
                type="submit"
              >
                {busy
                  ? register
                    ? "Creating account…"
                    : "Signing in…"
                  : register
                    ? "Create account"
                    : "Sign in"}

                {!busy && (
                  <ArrowRight size={17} aria-hidden="true" />
                )}
              </button>
            </fieldset>
          </form>

          <p className="bh-access-switch">
            {register
              ? "Already have an account? "
              : "New to BigasHub? "}

            <Link
              to={
                (register ? "/login" : "/register") + suffix
              }
            >
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </section>

        <aside className="bh-access-rail">
          <span className="bh-access-kicker">
            SHOP. TRACK. RESTOCK.
          </span>

          <h2>
            Your rice shopping,
            <br />
            in one place.
          </h2>

          <ul>
            {[
              [
                ShoppingBag,
                "Pick up your basket",
                "Keep your rice selections saved to your account.",
              ],
              [
                Package,
                "Follow every order",
                "Check payment and delivery updates from your orders.",
              ],
              [
                Sparkles,
                "Find your next staple",
                "Explore rice suggestions based on your budget and preferences.",
              ],
            ].map(([Icon, title, description]) => (
              <li key={title}>
                <Icon size={21} aria-hidden="true" />

                <div>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ul>

          <Link to="/">
            Explore the rice catalog
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </div>
  );
}

export function AccountPage() {
  const { user, ready, cart, online, logout } = useApp();
  const navigate = useNavigate();

  const [activity, setActivity] = useState(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const signingOut = useRef(false);

  useEffect(() => {
    if (!user?.id || !online) {
      setActivity(null);
      return;
    }

    const controller = new AbortController();
    let disposed = false;
    const ownerId = user.id;

    setActivity({ ownerId, loading: true });

    api("/orders?page=1&limit=3", {
      signal: controller.signal,
    })
      .then((result) => {
        if (!disposed) {
          setActivity({
            ownerId,
            loading: false,
            result,
          });
        }
      })
      .catch((error) => {
        if (!disposed && error.name !== "AbortError") {
          setActivity({
            ownerId,
            loading: false,
            error: error.message,
          });
        }
      });

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [user?.id, online, revision]);

  async function signOut() {
    if (signingOut.current || !online) return;

    signingOut.current = true;
    setBusy(true);
    setError("");

    try {
      await logout();
      navigate("/", { replace: true });
    } catch (error) {
      signingOut.current = false;
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="page-width loading-page" role="status">
        Opening your account…
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to={
          signingOut.current
            ? "/"
            : "/login?next=%2Faccount"
        }
        replace
      />
    );
  }

  const owned =
    activity?.ownerId === user.id ? activity : null;

  const loading = online && (!owned || owned.loading);
  const recent = owned?.result?.data || [];

  const orderCount = online
    ? owned?.result?.meta?.total
    : undefined;

  const packCount =
    online && cart
      ? cart.items.reduce(
          (sum, item) => sum + item.quantity,
          0,
        )
      : undefined;

  const role =
    user.role === "admin" ? "Administrator" : "Customer";

  const links = [
    [LayoutDashboard, "Overview", "/account"],
    [Package, "My orders", "/orders"],
    [ShoppingBag, "Shopping cart", "/cart"],
    [Sparkles, "Rice finder", "/rice-assistant"],
    ...(user.role === "admin"
      ? [
          [
            ShieldCheck,
            "Store administration",
            "/admin",
          ],
        ]
      : []),
  ];

  return (
    <div className="page-width bh-member-page">
      <div className="bh-member-shell">
        <aside className="bh-member-sidebar">
          <div className="bh-member-identity">
            <span
              className="bh-member-avatar"
              aria-hidden="true"
            >
              {accountInitials(user.displayName)}
            </span>

            <div>
              <strong>{user.displayName}</strong>
              <span>{role} account</span>
            </div>
          </div>

          <nav
            className="bh-member-nav"
            aria-label="Your account"
          >
            {links.map(([Icon, label, to]) => (
              <Link
                key={to}
                to={to}
                aria-current={
                  to === "/account" ? "page" : undefined
                }
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>

                {to === "/cart" &&
                  packCount !== undefined && (
                    <small>{packCount}</small>
                  )}
              </Link>
            ))}
          </nav>

          <button
            className="bh-member-signout"
            onClick={signOut}
            disabled={busy || !online}
          >
            <LogOut size={18} aria-hidden="true" />
            {busy ? "Signing out…" : "Sign out"}
          </button>
        </aside>

        <div className="bh-member-content">
          <header className="bh-member-heading">
            <div>
              <span className="bh-member-kicker">
                ACCOUNT / OVERVIEW
              </span>

              <h1>Your account</h1>

              <p>
                Manage your rice orders and get ready for
                your next shop.
              </p>
            </div>

            <Link className="button secondary" to="/">
              Shop rice
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </header>

          <ErrorBox error={error} />

          {!online && (
            <p
              className="bh-member-offline"
              role="status"
            >
              You’re offline. Reconnect to refresh orders
              or sign out.
            </p>
          )}

          <div className="bh-member-snapshot">
            <Link to="/orders">
              <Package size={21} aria-hidden="true" />

              <div>
                <span>Total orders</span>
                <strong>{orderCount ?? "—"}</strong>
              </div>

              <ArrowRight size={16} aria-hidden="true" />
            </Link>

            <Link to="/cart">
              <ShoppingBag size={21} aria-hidden="true" />

              <div>
                <span>Packs in your cart</span>
                <strong>{packCount ?? "—"}</strong>
              </div>

              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className="bh-member-grid">
            <section
              className="bh-member-panel bh-member-orders"
              aria-labelledby="member-orders-title"
            >
              <div className="bh-member-panel-heading">
                <h2 id="member-orders-title">
                  Recent orders
                </h2>

                <button
                  className="bh-member-refresh"
                  onClick={() =>
                    setRevision((value) => value + 1)
                  }
                  disabled={loading || !online}
                  aria-label="Refresh recent orders"
                >
                  <RefreshCw
                    size={16}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>
              </div>

              <div
                className="bh-member-order-list"
                aria-busy={loading}
              >
                {!online ? (
                  <p className="bh-member-message">
                    Order updates need an internet
                    connection.
                  </p>
                ) : loading ? (
                  <p
                    className="bh-member-message"
                    role="status"
                  >
                    Loading your recent orders…
                  </p>
                ) : owned?.error ? (
                  <div className="bh-member-message">
                    <ErrorBox error={owned.error} />

                    <button
                      className="button secondary"
                      onClick={() =>
                        setRevision((value) => value + 1)
                      }
                    >
                      Try again
                    </button>
                  </div>
                ) : recent.length ? (
                  <ul>
                    {recent.map((order) => (
                      <li key={order.id}>
                        <Link
                          className="bh-member-order-link"
                          to={"/orders/" + order.id}
                        >
                          <div className="bh-member-order-info">
                            <strong>
                              {order.orderNumber}
                            </strong>

                            <time
                              dateTime={order.createdAt}
                            >
                              {orderDate(order.createdAt)}
                            </time>
                          </div>

                          <div className="bh-member-order-meta">
                            <strong>
                              {money(
                                order.totals.totalCentavos,
                              )}
                            </strong>

                            <OrderStatus
                              status={order.status}
                            />
                          </div>

                          <ArrowRight
                            size={17}
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="bh-member-message">
                    <Package
                      size={28}
                      aria-hidden="true"
                    />

                    <h3>Your first order starts here</h3>
                    <p>
                      Find a rice pack for your next meal.
                    </p>

                    <Link
                      className="button secondary"
                      to="/"
                    >
                      Browse rice
                    </Link>
                  </div>
                )}
              </div>

              <Link
                className="bh-member-panel-footer"
                to="/orders"
              >
                View all orders
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                />
              </Link>
            </section>

            <div className="bh-member-details">
              <section
                className="bh-member-panel"
                aria-labelledby="member-profile-title"
              >
                <div className="bh-member-panel-heading">
                  <h2 id="member-profile-title">
                    Profile details
                  </h2>

                  <UserRound
                    size={18}
                    aria-hidden="true"
                  />
                </div>

                <dl className="bh-member-profile">
                  <div>
                    <dt>Full name</dt>
                    <dd>{user.displayName}</dd>
                  </div>

                  <div>
                    <dt>Email address</dt>
                    <dd>{user.email}</dd>
                  </div>

                  <div>
                    <dt>Account type</dt>
                    <dd>{role}</dd>
                  </div>
                </dl>
              </section>

              <section className="bh-member-finder">
                <Sparkles
                  size={23}
                  aria-hidden="true"
                />

                <h2>A better match for your budget</h2>

                <p>
                  Tell our rice finder what you like.
                  Explore matching packs from the catalog.
                </p>

                <Link to="/rice-assistant">
                  Find my rice
                  <ArrowRight
                    size={17}
                    aria-hidden="true"
                  />
                </Link>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}