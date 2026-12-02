import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { api, money, kg } from "../api/client";
import { useApp } from "../context/AppContext";
import { RiceArt } from "../components/RiceArt";
import { ErrorBox } from "../components/Layout";
export function ProductPage() {
  const [searchParams] = useSearchParams();
  const requestedPack = searchParams.get("pack");
  const { id } = useParams(),
    navigate = useNavigate(),
    { user, add, online } = useApp();
  const [product, setProduct] = useState(null),
    [format, setFormat] = useState(""),
    [count, setCount] = useState(1),
    [quote, setQuote] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    setProduct(null);
    setError("");
    const abort = new AbortController();
    api("/products/" + id, { signal: abort.signal })
      .then((r) => {
        setProduct(r.data);
        setFormat(
  r.data.packOptions.find(
    (pack) => pack.id === requestedPack,
  )?.id ||
    r.data.packOptions[0]?.id ||
    "",
);
        setCount(1);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => abort.abort();
  }, [id, requestedPack]);
  useEffect(() => {
    if (!format || !online) return;
    const abort = new AbortController();
    setQuote(null);
    setError("");
    api("/quotes", {
      method: "POST",
      body: { items: [{ packOptionId: format, quantity: count }] },
      signal: abort.signal,
    })
      .then((r) => setQuote(r.data))
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => abort.abort();
  }, [format, count, online]);
  async function addToCart() {
    if (!user) {
      navigate("/login?next=" + encodeURIComponent("/rice/" + id));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await add(format, count);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!product)
    return (
      <div className="page-width loading-page">
        <ErrorBox error={error} />
        {!error && <p>Finding your rice…</p>}
      </div>
    );
  const selected = product.packOptions.find((p) => p.id === format);
  return (
    <div className="page-width detail-page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link
  to={user?.role === "admin" ? "/store-preview" : "/"}
>
  Shop rice
</Link>
        <ChevronRight size={14} />
        <span>{product.name}</span>
      </nav>
      <div className="detail-grid">
        <div
          className={
            "detail-visual category-" +
            product.categoryName.split(" ")[0].toLowerCase()
          }
        >
          <RiceArt category={product.categoryName} name={product.name} src={product.imageUrl} large />
        </div>
        <div className="detail-copy">
          <span className="eyebrow muted">{product.categoryName}</span>
          <h1>{product.name}</h1>
          <div className="detail-price">
            {money(product.basePriceCentavosPerKg)}
            <span> per kilogram</span>
          </div>
          <p className="description">{product.description}</p>
          <div className="availability">
            <span />
            {kg(product.availableGrams)} available
          </div>
          <fieldset className="format-field">
            <legend>Pick your pack</legend>
            <div>
              {product.packOptions.map((p) => (
                <button
                  key={p.id}
                  className={format === p.id ? "selected" : ""}
                  aria-pressed={format === p.id}
                  onClick={() => setFormat(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="quantity-row">
            <label htmlFor="pack-count">Number of packs</label>
            <div className="stepper">
              <button
                aria-label="Remove one pack"
                disabled={count <= 1}
                onClick={() => setCount((n) => n - 1)}
              >
                <Minus size={16} />
              </button>
              <input
                id="pack-count"
                type="number"
                inputMode="numeric"
                min="1"
                max="1000"
                value={count}
                onChange={(e) =>
                  setCount(
                    Math.max(1, Math.min(1000, Number(e.target.value) || 1)),
                  )
                }
              />
              <button
                aria-label="Add one pack"
                disabled={count >= 1000}
                onClick={() => setCount((n) => n + 1)}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
          <div className="quote-strip">
            <span>
              {kg((selected?.weightGrams || 0) * count)} selected
            </span>
            <strong>
              {quote
                ? money(
                    quote.totals.subtotalCentavos -
                      quote.totals.bulkDiscountCentavos,
                  )
                : "—"}
            </strong>
          </div>
          {quote?.totals.bulkDiscountCentavos > 0 && (
            <p className="savings">
              Bulk savings: {money(quote.totals.bulkDiscountCentavos)}
            </p>
          )}
          <ErrorBox error={error} />
          <button
            className="button full"
            disabled={!online || busy || !format || !quote}
            onClick={addToCart}
          >
            <ShoppingBag size={19} />
            {busy
              ? "Adding rice…"
              : user
                ? "Add to cart"
                : "Sign in to add to cart"}
          </button>
          <p className="detail-small">
            <ShieldCheck size={15} />
            Your cart is saved to your account. Stock is checked again at
            checkout.
          </p>
          <div className="bulk-panel">
            <Scale size={22} />
            <div>
              <h3>A little more rice. A little more value.</h3>
              {product.priceTiers.map((t) => (
                <p key={t.id}>
                  {kg(t.minWeightGrams)} or more:{" "}
                  <strong>{t.discountBps / 100}% bulk savings</strong>
                </p>
              ))}
              <small>
                Mix pack sizes of this rice to reach the same weight tier.
              </small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
