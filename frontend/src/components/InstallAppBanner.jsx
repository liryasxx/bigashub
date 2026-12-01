import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import "../install-app.css";

const DISMISSED = "bigashub:install-dismissed-until";
const INSTALLED = "bigashub:pwa-installed";
const WEEK = 7 * 24 * 60 * 60 * 1000;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {}
}

function standalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

export function InstallAppBanner({ blocked = false }) {
  const { pathname } = useLocation();

  const [mobile, setMobile] = useState(
    () => window.matchMedia("(max-width: 900px)").matches,
  );

  const [installed, setInstalled] = useState(
    () => standalone() || read(INSTALLED) === "1",
  );

  const [dismissed, setDismissed] = useState(
    () => Number(read(DISMISSED)) > Date.now(),
  );

  const [ready, setReady] = useState(false);
  const [promptEvent, setPromptEvent] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  const installing = useRef(false);

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 900px)");
    const appQuery = window.matchMedia("(display-mode: standalone)");

    const onMobile = () => setMobile(mobileQuery.matches);

    const onMode = () => {
      if (standalone()) save(INSTALLED, "1");

      setInstalled(
        standalone() || read(INSTALLED) === "1",
      );
    };

    const onPrompt = (event) => {
      event.preventDefault();

      save(INSTALLED, null);
      setInstalled(standalone());
      setPromptEvent(event);
    };

    const onInstalled = () => {
      save(INSTALLED, "1");

      setInstalled(true);
      setPromptEvent(null);
    };

    const onStorage = (event) => {
      if (event.key === DISMISSED || event.key === null) {
        setDismissed(
          Number(read(DISMISSED)) > Date.now(),
        );
      }

      if (event.key === INSTALLED || event.key === null) {
        onMode();
      }
    };

    const onFocus = () => {
      queueMicrotask(() => {
        setEditing(
          Boolean(
            document.activeElement?.matches(
              "input, textarea, select, [contenteditable='true']",
            ),
          ),
        );
      });
    };

    onMode();

    const timer = window.setTimeout(
      () => setReady(true),
      3000,
    );

    mobileQuery.addEventListener("change", onMobile);
    appQuery.addEventListener("change", onMode);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("storage", onStorage);

    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onFocus);

    return () => {
      window.clearTimeout(timer);

      mobileQuery.removeEventListener("change", onMobile);
      appQuery.removeEventListener("change", onMode);

      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("storage", onStorage);

      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onFocus);
    };
  }, []);

  function dismiss() {
    save(DISMISSED, String(Date.now() + WEEK));

    setDismissed(true);
    setShowHelp(false);
  }

  async function install() {
    if (installing.current) return;

    if (!promptEvent) {
      setShowHelp((value) => !value);
      return;
    }

    const event = promptEvent;

    installing.current = true;
    setBusy(true);
    setPromptEvent(null);

    try {
      const result = await event.prompt();
      const choice = result || await event.userChoice;

      if (choice?.outcome === "accepted") {
        save(INSTALLED, "1");
        setInstalled(true);
      } else {
        dismiss();
      }
    } catch {
      setShowHelp(true);
    } finally {
      installing.current = false;
      setBusy(false);
    }
  }

  const sensitivePage =
    /^\/(cart|checkout|login|register|admin)(\/|$)/.test(pathname) ||
    /^\/orders\/[^/]+/.test(pathname);

  if (
    !mobile ||
    !ready ||
    installed ||
    dismissed ||
    blocked ||
    editing ||
    sensitivePage
  ) {
    return null;
  }

  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (
      navigator.platform === "MacIntel" &&
      navigator.maxTouchPoints > 1
    );

  return (
    <aside
      className="bh-install-banner"
      aria-labelledby="bh-install-title"
    >
      <img
        className="bh-install-icon"
        src="/icons/icon-192.png"
        width="44"
        height="44"
        alt=""
      />

      <div className="bh-install-copy">
        <h2 id="bh-install-title">
          Keep BigasHub close.
        </h2>

        <p>
          Add it to your home screen for quicker access
          to the store.
        </p>
      </div>

      <button
        className="bh-install-close"
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install suggestion"
      >
        <span aria-hidden="true">×</span>
      </button>

      {showHelp && (
        <p className="bh-install-help" role="status">
          {ios
            ? "In Safari, tap Share, then Add to Home Screen, then Add."
            : "Open your browser’s menu (⋮), then choose Install app or Add to Home screen. If neither appears, try opening BigasHub in Chrome."}
        </p>
      )}

      <div className="bh-install-actions">
        <button
          className="bh-install-later"
          type="button"
          onClick={dismiss}
        >
          Not now
        </button>

        <button
          className="bh-install-button"
          type="button"
          onClick={install}
          disabled={busy}
        >
          {busy
            ? "Opening…"
            : promptEvent
              ? "Install app"
              : showHelp
                ? "Hide steps"
                : "How to install"}
        </button>
      </div>
    </aside>
  );
}