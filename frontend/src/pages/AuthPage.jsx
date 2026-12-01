import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { useApp } from "../context/AppContext";
import "../auth.css";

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

  const suffix = "?next=" + encodeURIComponent(next);

  const [form, setForm] = useState({
    displayName: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const submitting = useRef(false);
  const active = useRef(false);

  useEffect(() => {
    active.current = true;

    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    setError("");
    setShow(false);

    setForm((current) => ({
      ...current,
      password: "",
    }));
  }, [register]);

  function update(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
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

      if (active.current) {
        navigate(next, { replace: true });
      }
    } catch (failure) {
      if (active.current) {
        setError(failure.message || "Please try again.");
      }
    } finally {
      submitting.current = false;

      if (active.current) {
        setBusy(false);
      }
    }
  }

  if (!ready) {
    return (
      <div className="page-width loading-page" role="status">
        Opening your account…
      </div>
    );
  }

  if (user) {
    return <Navigate to={next} replace />;
  }

  return (
    <div className="page-width bh-auth-page">
      <div className="bh-auth-shell">
        <Link className="bh-auth-back" to="/">
          ← Back to shopping
        </Link>

        <section
          className="bh-auth-card"
          aria-labelledby="bh-auth-title"
        >
          <header className="bh-auth-heading">
            <p className="bh-auth-caption">
              BigasHub account
            </p>

            <h1 id="bh-auth-title">
              {register ? "Create an account" : "Sign in"}
            </h1>

            <p>
              {register
                ? "Enter your details to save your cart and manage your orders."
                : "Enter your email and password to access your account."}
            </p>
          </header>

          {error && (
            <div className="bh-auth-error" role="alert">
              {error}
            </div>
          )}

          {!online && (
            <p className="bh-auth-offline" role="status">
              Reconnect to continue with your account.
            </p>
          )}

          <form onSubmit={submit} aria-busy={busy}>
            <fieldset disabled={busy || !online}>
              <legend className="sr-only">
                {register
                  ? "Create account details"
                  : "Sign-in details"}
              </legend>

              {register && (
                <div className="bh-auth-field">
                  <label htmlFor="bh-auth-name">
                    Full name
                  </label>

                  <div className="bh-auth-control">
                    <input
                      id="bh-auth-name"
                      name="displayName"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={100}
                      value={form.displayName}
                      onChange={update}
                    />
                  </div>
                </div>
              )}

              <div className="bh-auth-field">
                <label htmlFor="bh-auth-email">
                  Email address
                </label>

                <div className="bh-auth-control">
                  <input
                    id="bh-auth-email"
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
                </div>
              </div>

              <div className="bh-auth-field">
                <label htmlFor="bh-auth-password">
                  Password
                </label>

                <div className="bh-auth-control">
                  <input
                    id="bh-auth-password"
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
                        ? "bh-auth-password-help"
                        : undefined
                    }
                    value={form.password}
                    onChange={update}
                  />

                  <button
                    className="bh-auth-reveal"
                    type="button"
                    aria-label={
                      show
                        ? "Hide password"
                        : "Show password"
                    }
                    aria-pressed={show}
                    onClick={() => setShow((value) => !value)}
                  >
                    {show ? "Hide" : "Show"}
                  </button>
                </div>

                {register && (
                  <p
                    className="bh-auth-help"
                    id="bh-auth-password-help"
                  >
                    Use at least 12 characters.
                  </p>
                )}
              </div>

              <button
                className="bh-auth-submit"
                type="submit"
              >
                {busy
                  ? register
                    ? "Creating account…"
                    : "Signing in…"
                  : register
                    ? "Create account"
                    : "Sign in"}
              </button>
            </fieldset>
          </form>

          <div className="bh-auth-switch">
            <span>
              {register
                ? "Already registered?"
                : "New customer?"}
            </span>

            <Link
              to={(register ? "/login" : "/register") + suffix}
              aria-disabled={busy || undefined}
              tabIndex={busy ? -1 : undefined}
              onClick={(event) => {
                if (submitting.current) {
                  event.preventDefault();
                }
              }}
            >
              {register
                ? "Sign in to your account"
                : "Create a BigasHub account"}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}