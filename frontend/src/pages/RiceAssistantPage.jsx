import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { EmptyState, ErrorBox } from "../components/Layout";
import { RiceArt } from "../components/RiceArt";
import { runRiceSearch } from "../components/rice-assistant-request.js";

export function RiceAssistantPage() {
  const { user, ready, online, add, setNotice } = useApp();

  const [budget, setBudget] = useState("500.00");
  const [weight, setWeight] = useState("5000");
  const [preferences, setPreferences] = useState(
    "Everyday rice for family meals.",
  );

  const [result, setResult] = useState(null);
  const [view, setView] = useState("all");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(null);

  const request = useRef(null);
  const generation = useRef(0);

  useEffect(() => {
    setResult(null);
    setView("all");
    setError("");
    setBusy(false);
    setBudget("500.00");
    setWeight("5000");
    setPreferences("Everyday rice for family meals.");

    return () => {
      generation.current++;
      request.current?.abort();
    };
  }, [user?.id]);

  async function submit(event) {
    event.preventDefault();

    if (busy || !online) return;

    const budgetCentavos = Math.round(
      Number(budget) * 100,
    );

    if (
      !Number.isSafeInteger(budgetCentavos) ||
      budgetCentavos < 100 ||
      budgetCentavos > 10000000
    ) {
      setError(
        "Enter a rice budget between ₱1 and ₱100,000.",
      );
      return;
    }

    request.current?.abort();

    const controller = new AbortController();
    request.current = controller;

    const current = ++generation.current;

    setBusy(true);
    setError("");
    setResult(null);
    setView("all");

    try {
      const response = await runRiceSearch(
        (signal) =>
          api("/ai/recommendations", {
            method: "POST",
            signal,
            body: {
              budgetCentavos,
              weightGrams: Number(weight),
              preferences,
            },
          }),
        { signal: controller.signal },
      );

      if (generation.current === current) {
        setResult({
          ...response.data,
          budgetCentavos,
          weightGrams: Number(weight),
        });
      }
    } catch (failure) {
      if (
        generation.current === current &&
        failure.name !== "AbortError"
      ) {
        setError(failure.message);
      }
    } finally {
      if (generation.current === current) {
        setBusy(false);
      }
    }
  }

  function cancel() {
    generation.current++;
    request.current?.abort();
    setBusy(false);
    setNotice("Rice search cancelled.");
  }

  async function addPack(option) {
    if (adding || !online) return;

    setAdding(option.packOptionId);
    setError("");

    try {
      await add(option.packOptionId, 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setAdding(null);
    }
  }

  const hasFullList = Array.isArray(result?.matches);

  const matches = hasFullList
    ? result.matches
    : result?.recommendations || [];

  const picks = result?.recommendations || [];
  const shown = view === "ai" ? picks : matches;

  const pickRanks = new Map(
    picks.map((option, index) => [
      option.packOptionId,
      index + 1,
    ]),
  );

  if (!ready) {
    return (
      <div className="page-width loading-page">
        Opening the rice assistant…
      </div>
    );
  }

  if (!user) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Find rice for your table."
        link="/login?next=/rice-assistant"
        label="Sign in"
      >
        Sign in to get suggestions based on your budget
        and cooking preferences.
      </EmptyState>
    );
  }

  return (
    <div className="page-width rice-assistant-page">
      <Link className="text-link" to="/">
        ← Shop rice
      </Link>

      <span className="eyebrow muted">
        YOUR AI RICE FINDER
      </span>

      <h1>A little help choosing rice.</h1>

      <p className="page-intro">
        See every available pack within your rice budget,
        with up to three preference picks from Gemini.
      </p>

      {!online && (
        <p className="checkout-info" role="status">
          Reconnect to search current rice products.
        </p>
      )}

      <ErrorBox error={error} />

      <form
        className="rice-assistant-form"
        onSubmit={submit}
      >
        <div className="rice-assistant-fields">
          <label>
            Rice budget in pesos

            <input
              type="number"
              inputMode="decimal"
              min="1"
              max="100000"
              step="0.01"
              required
              disabled={busy}
              value={budget}
              onChange={(event) => {
                setBudget(event.target.value);
                setResult(null);
              }}
            />

            <small>
              Budget for one pack. Delivery and coupons
              are calculated at checkout.
            </small>
          </label>

          <label>
            Pack size

            <select
              disabled={busy}
              value={weight}
              onChange={(event) => {
                setWeight(event.target.value);
                setResult(null);
              }}
            >
              {[1000, 5000, 25000, 50000].map(
                (grams) => (
                  <option key={grams} value={grams}>
                    {kg(grams)}
                  </option>
                ),
              )}
            </select>
          </label>
        </div>

        <label>
          Cooking preferences for AI picks

          <textarea
            required
            minLength={3}
            maxLength={400}
            rows={3}
            disabled={busy}
            value={preferences}
            onChange={(event) => {
              setPreferences(event.target.value);
              setResult(null);
            }}
            placeholder="For example: white rice for everyday family meals, with soft cooked grains."
          />
        </label>

        <p className="rice-assistant-help">
          Budget and pack size filter the full list.
          Cooking preferences help Gemini choose its
          shortlist; they do not hide the other budget
          matches.
        </p>

        <div className="rice-assistant-actions">
          <button
            className="button"
            disabled={busy || !online || Boolean(adding)}
          >
            {busy
              ? "Finding your rice…"
              : "Find rice with AI"}
          </button>

          {busy && (
            <button
              type="button"
              className="button secondary"
              onClick={cancel}
            >
              Cancel search
            </button>
          )}
        </div>

        {busy && (
          <p role="status">
            Finding rice matches. You can cancel while
            Gemini responds.
          </p>
        )}
      </form>

      {result && (
        <section
          className="rice-assistant-results"
          aria-live="polite"
          aria-labelledby="rice-results-title"
        >
          <h2 id="rice-results-title">
            {!matches.length
              ? "No packs within this budget"
              : view === "ai"
                ? "AI picks for you"
                : hasFullList
                  ? "All matching rice"
                  : "AI suggestions"}
          </h2>

          <p>
            {view === "ai"
              ? "Gemini ranked these available packs using your cooking preferences."
              : result.message}
          </p>

          <p className="rice-assistant-meta">
            {kg(result.weightGrams)} packs ·{" "}
            {money(result.budgetCentavos)} rice budget
            {hasFullList
              ? ` · ${matches.length} catalog matches`
              : " · AI shortlist"}
          </p>

          {hasFullList && matches.length > 0 && (
            <div
              className="rice-assistant-result-filters"
              role="group"
              aria-label="Rice results"
            >
              <button
                type="button"
                aria-pressed={view === "all"}
                onClick={() => setView("all")}
              >
                All matches ({matches.length})
              </button>

              <button
                type="button"
                aria-pressed={view === "ai"}
                disabled={!picks.length}
                onClick={() => setView("ai")}
              >
                AI picks ({picks.length})
              </button>
            </div>
          )}

          <div className="rice-assistant-cards">
            {shown.map((option) => (
              <article key={option.packOptionId}>
                <span
                  className={
                    pickRanks.has(option.packOptionId)
                      ? "rice-assistant-pick"
                      : "eyebrow muted"
                  }
                >
                  {pickRanks.has(option.packOptionId)
                    ? `AI PICK ${pickRanks.get(option.packOptionId)}`
                    : "CATALOG MATCH"}
                </span>

                <div className="rice-assistant-photo">
                  <RiceArt
                    category={option.categoryName}
                    name={option.name}
                    src={option.imageUrl}
                  />
                </div>

                <span className="rice-assistant-category">
                  {option.categoryName}
                </span>

                <h3>{option.name}</h3>

                <p>{option.formatLabel} · one pack</p>

                <strong className="rice-assistant-price">
                  {money(option.priceCentavos)}
                </strong>

                <small>
                  Rice price checked by BigasHub.
                </small>

                <button
                  type="button"
                  className="button full"
                  disabled={!online || Boolean(adding)}
                  onClick={() => addPack(option)}
                >
                  {adding === option.packOptionId
                    ? "Adding…"
                    : "Add one pack"}
                </button>

                <Link
                  className="text-link"
                  to={option.productUrl}
                >
                  View rice details
                </Link>
              </article>
            ))}
          </div>

          <p className="summary-note">
            Prices and availability are checked again when
            you add rice and check out. This search does
            not reserve stock.
          </p>
        </section>
      )}
    </div>
  );
}