import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, ShoppingBasket } from "lucide-react";
import { api, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { RiceArt } from "./RiceArt";
import "../product-card.css";

export function ProductCard({ product }) {
  const { user, add, online } = useApp();
  const navigate = useNavigate();
  const groupId = useId();

  const packs = product.packOptions.filter(
    (pack) => pack.active !== false,
  );

  const [packId, setPackId] = useState("");

  const selected =
    packs.find((pack) => pack.id === packId) ||
    packs.find(
      (pack) => pack.weightGrams <= product.availableGrams,
    ) ||
    packs[0];

  const available = Boolean(
    selected &&
    selected.weightGrams <= product.availableGrams,
  );

  const hasStock = packs.some(
    (pack) => pack.weightGrams <= product.availableGrams,
  );

  const isAdmin = user?.role === "admin";

  const key =
    `${product.id}:${selected?.id}:` +
    `${product.version}:${product.availableGrams}`;

  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submitting = useRef(false);

  const current = quote?.key === key ? quote : null;

  const href =
    `/rice/${product.id}` +
    (selected ? `?pack=${selected.id}` : "");

  const priced =
    online &&
    available &&
    current?.price != null;

  const priceText = !online
    ? "Reconnect for price"
    : !packs.length
      ? "No packs available"
      : !available
        ? "Pack unavailable"
        : current?.price != null
          ? money(current.price)
          : current?.error
            ? "Price unavailable"
            : "Checking price…";

  const stockText = !online
    ? "Offline catalog"
    : !hasStock
      ? "Out of stock"
      : !available
        ? "Pack unavailable"
        : "In stock";

  useEffect(() => {
    if (!selected || !available || !online) return;

    const controller = new AbortController();

    const timer = setTimeout(() => {
      controller.abort();

      setQuote({
        key,
        error:
          "Price check timed out. Open product details to retry.",
      });
    }, 25000);

    api("/quotes", {
      method: "POST",
      body: {
        items: [
          {
            packOptionId: selected.id,
            quantity: 1,
          },
        ],
      },
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setQuote({
            key,
            price: result.data.items[0].lineTotalCentavos,
          });
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setQuote({
            key,
            error: failure.message,
          });
        }
      })
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, online, available]);

  async function addPack() {
    if (submitting.current || isAdmin || !priced) return;

    if (!user) {
      navigate(
        "/login?next=" + encodeURIComponent(href),
      );
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError("");

    try {
      await add(selected.id, 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <article
      className="bh-rice-card"
      aria-labelledby={`${groupId}-title`}
    >
      <div className="bh-rice-visual">
        <Link
          className="bh-rice-photo"
          to={href}
          aria-label={`View ${product.name}`}
        >
          <RiceArt
            category={product.categoryName}
            name={product.name}
            src={product.imageUrl}
          />
        </Link>

        <span
          className={
            "bh-rice-stock" +
            (online && available ? " is-available" : "")
          }
        >
          <span aria-hidden="true" />
          {stockText}
        </span>
      </div>

      <div className="bh-rice-body">
        <div className="bh-rice-heading">
          <span className="bh-rice-category">
            {product.categoryName}
          </span>

          <h3 id={`${groupId}-title`}>
            <Link to={href}>{product.name}</Link>
          </h3>

          <p className="bh-rice-base">
            {money(product.basePriceCentavosPerKg)}
            {" / kg base price"}
          </p>
        </div>

        <fieldset
          className="bh-rice-packs"
          disabled={busy}
        >
          <legend>
            Pack size
            <span className="sr-only">
              {" for "}{product.name}
            </span>
          </legend>

          <div className="bh-rice-pack-options">
            {packs.map((pack) => (
              <label
                className="bh-rice-pack"
                key={pack.id}
              >
                <input
                  type="radio"
                  name={`${groupId}-pack`}
                  value={pack.id}
                  checked={selected?.id === pack.id}
                  disabled={
                    pack.weightGrams >
                    product.availableGrams
                  }
                  onChange={() => {
                    setPackId(pack.id);
                    setError("");
                  }}
                />

                <span>
                  {pack.label}

                  {pack.weightGrams >
                    product.availableGrams && (
                    <span className="sr-only">
                      {" — unavailable"}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>

          {!packs.length && (
            <p className="bh-rice-no-packs">
              No pack sizes available.
            </p>
          )}
        </fieldset>

        <div className="bh-rice-purchase">
          <div
            className={
              "bh-rice-price" +
              (priced ? "" : " is-message")
            }
            aria-live="polite"
            aria-atomic="true"
          >
            <strong>{priceText}</strong>

            <small>
              {selected
                ? `${selected.label} · delivery extra`
                : "Choose another rice variety"}
            </small>
          </div>

          {!isAdmin && (
            <button
              type="button"
              className="bh-add bh-rice-add"
              onClick={addPack}
              disabled={busy || !priced}
              aria-label={
                busy
                  ? `Adding ${product.name}`
                  : `Add ${selected?.label || "pack"} of ${product.name} to basket`
              }
            >
              <ShoppingBasket
                size={17}
                aria-hidden="true"
              />

              <span>
                {busy ? "Adding…" : "Add pack"}
              </span>
            </button>
          )}

          <Link
            to={href}
            className="bh-rice-details"
          >
            Product details
            <ArrowUpRight
              size={15}
              aria-hidden="true"
            />
          </Link>
        </div>

        {(error ||
          (online && available && current?.error)) && (
          <p className="bh-rice-error" role="alert">
            {error || current.error}
          </p>
        )}
      </div>
    </article>
  );
}