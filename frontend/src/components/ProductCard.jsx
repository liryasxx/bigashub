import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { api, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { RiceArt } from "./RiceArt";

export function ProductCard({ product }) {
  const { user, add, online } = useApp();
  const navigate = useNavigate();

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

  const key = `${product.id}:${selected?.id}:${product.version}:${product.availableGrams}`;

  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submitting = useRef(false);
  const current = quote?.key === key ? quote : null;

  const href =
    `/rice/${product.id}` +
    (selected ? `?pack=${selected.id}` : "");

  useEffect(() => {
    if (!selected || !available || !online) return;

    const controller = new AbortController();

    const timer = setTimeout(() => {
      controller.abort();

      setQuote({
        key,
        error: "Price check timed out. Open product to retry.",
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
    if (
      submitting.current ||
      !available ||
      !online ||
      current?.price == null
    ) {
      return;
    }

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
    <article className="bh-product">
      <Link
        className="bh-product-photo"
        to={href}
        aria-label={`View ${product.name}`}
      >
        <RiceArt
          category={product.categoryName}
          name={product.name}
          src={product.imageUrl}
        />

        {!available && (
          <span className="bh-stock-label">
            Unavailable
          </span>
        )}
      </Link>

      <div className="bh-product-body">
        <span className="bh-product-category">
          {product.categoryName}
        </span>

        <h3>
          <Link to={href}>{product.name}</Link>
        </h3>

        <p className="bh-unit-price">
          {money(product.basePriceCentavosPerKg)}
          {" "}
          <span>/ kg base price</span>
        </p>

        <label className="bh-pack-select">
          <span className="sr-only">
            Pack size for {product.name}
          </span>

          <select
            value={selected?.id || ""}
            disabled={busy || !packs.length}
            onChange={(event) => {
              setPackId(event.target.value);
              setError("");
            }}
          >
            {packs.map((pack) => (
              <option
                key={pack.id}
                value={pack.id}
                disabled={
                  pack.weightGrams >
                  product.availableGrams
                }
              >
                {pack.label}
                {pack.weightGrams >
                product.availableGrams
                  ? " · Out of stock"
                  : ""}
              </option>
            ))}

            {!packs.length && (
              <option value="">
                No packs available
              </option>
            )}
          </select>
        </label>

        <div
          className="bh-pack-price"
          aria-live="polite"
        >
          <strong>
            {!online
              ? "Offline"
              : !available
                ? "Sold out"
                : current?.price != null
                  ? money(current.price)
                  : current?.error
                    ? "Price unavailable"
                    : "Checking price…"}
          </strong>

          <small>
            per pack · delivery extra
          </small>
        </div>

        <button
          className="button bh-add"
          onClick={addPack}
          disabled={
            busy ||
            !online ||
            !available ||
            current?.price == null
          }
        >
          <Plus size={17} />
          {busy ? "Adding…" : "Add to cart"}
        </button>

        {(error || current?.error) && (
          <p
            className="bh-card-error"
            role="alert"
          >
            {error || current.error}
          </p>
        )}

        <Link
          to={href}
          className="bh-product-details"
        >
          View details
        </Link>
      </div>
    </article>
  );
}