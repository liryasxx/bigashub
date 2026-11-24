import { useEffect, useState } from "react";
import {
  Link,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { api } from "../api/client";
import { useApp } from "../context/AppContext";
import {
  EmptyState,
  ErrorBox,
} from "../components/Layout";
import { ProductCard } from "../components/ProductCard";

const LIMIT = 12;

export function ShopPage() {
  const [params, setParams] = useSearchParams();
  const { online } = useApp();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [categoryError, setCategoryError] =
    useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  const [filtersOpen, setFiltersOpen] =
    useState(() =>
      window.matchMedia("(min-width: 901px)")
        .matches,
    );

  const category =
    params.get("categoryId") || "";

  const search = params.get("search") || "";

  const sort = [
    "newest",
    "price_asc",
    "price_desc",
  ].includes(params.get("sort"))
    ? params.get("sort")
    : "newest";

  const requestedPage = Number(
    params.get("page") || 1,
  );

  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0
      ? Math.min(requestedPage, 1000000)
      : 1;

  const inStock =
    params.get("inStock") === "true";

  const bulk = params.get("bulk") === "true";

  useEffect(() => {
    const media = window.matchMedia(
      "(min-width: 901px)",
    );

    const changed = () =>
      setFiltersOpen(media.matches);

    media.addEventListener("change", changed);

    return () =>
      media.removeEventListener(
        "change",
        changed,
      );
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    setCategoryError("");

    api("/categories?limit=100", {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setCategories(result.data);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setCategoryError(failure.message);
        }
      });

    return () => controller.abort();
  }, [online, revision]);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError("");

    const query = new URLSearchParams({
      limit: String(LIMIT),
      page: String(page),
      sort,
    });

    if (category) {
      query.set("categoryId", category);
    }

    if (search) {
      query.set("search", search);
    }

    if (inStock) {
      query.set("inStock", "true");
    }

    api("/products?" + query, {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setProducts(result.data);
          setMeta(result.meta);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(failure.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    category,
    search,
    sort,
    page,
    inStock,
    online,
    revision,
  ]);

  function filter(key, value) {
    const next = new URLSearchParams(params);

    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }

    if (key !== "page") {
      next.delete("page");
    }

    setParams(next, {
      preventScrollReset: true,
    });
  }

  const pages = Math.max(
    1,
    Math.ceil((meta?.total || 0) / LIMIT),
  );

  const activeCategory = categories.find(
    (item) => item.id === category,
  );

  return (
    <div className="page-width bh-shop">
      <section
        className="bh-shop-intro"
        aria-label="Welcome to BigasHub"
      >
        <div>
          <span className="bh-kicker">
            BIGASHUB / THE RICE STORE
          </span>

          <h1>
            The rice shelf<span>.</span>
          </h1>

          <p>
            Choose your variety. Pick your pack.
            Restock your table.
          </p>
        </div>

        <Link
          className="bh-rice-desk"
          to="/rice-assistant"
        >
          <Sparkles size={23} />

          <span>
            <small>THE RICE DESK / AI</small>

            <strong>
              A budget. A preference.
              <br />
              Your next rice pick.
            </strong>
          </span>

          <ArrowRight size={22} />
        </Link>
      </section>

      <section
        className="bh-catalog"
        id="rice-catalog"
        aria-labelledby="bh-catalog-title"
      >
        <aside className="bh-sidebar">
          <details
            className="bh-filter-panel"
            open={filtersOpen}
            onToggle={(event) =>
              setFiltersOpen(
                event.currentTarget.open,
              )
            }
          >
            <summary>
              <SlidersHorizontal size={17} />
              Browse & filter
            </summary>

            <div className="bh-filter-content">
              <h2>Rice varieties</h2>

              <div className="bh-category-list">
                <button
                  className={
                    !category ? "selected" : ""
                  }
                  aria-pressed={!category}
                  onClick={() =>
                    filter("categoryId", "")
                  }
                >
                  All rice
                  <ChevronRight size={15} />
                </button>

                {categories.map((item) => (
                  <button
                    key={item.id}
                    className={
                      category === item.id
                        ? "selected"
                        : ""
                    }
                    aria-pressed={
                      category === item.id
                    }
                    onClick={() =>
                      filter(
                        "categoryId",
                        item.id,
                      )
                    }
                  >
                    {item.name}
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>

              {categoryError && (
                <p className="bh-card-error">
                  Categories could not load.{" "}
                  <button
                    className="bh-inline-button"
                    onClick={() =>
                      setRevision(
                        (value) => value + 1,
                      )
                    }
                  >
                    Retry
                  </button>
                </p>
              )}

              <label className="bh-stock-filter">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(event) =>
                    filter(
                      "inStock",
                      event.target.checked
                        ? "true"
                        : "",
                    )
                  }
                />
                In stock only
              </label>

              <div className="bh-sidebar-note">
                <strong>Buying more?</strong>

                <p>
                  Eligible bulk savings are
                  included in your quote. Compare
                  pack sizes before adding.
                </p>

                <Link to="/?bulk=true#rice-catalog">
                  About bulk pricing
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </details>
        </aside>

        <div className="bh-catalog-main">
          <div className="bh-catalog-toolbar">
            <div>
              <h2 id="bh-catalog-title">
                {activeCategory?.name ||
                  "All rice"}
              </h2>

              <p role="status">
                {loading
                  ? "Loading the shelf…"
                  : error
                    ? "Catalog unavailable"
                    : `${meta?.total || 0} products${
                        search
                          ? ` matching “${search}”`
                          : ""
                      }`}
              </p>
            </div>

            <label className="bh-sort">
              <span>Sort by</span>

              <select
                value={sort}
                onChange={(event) =>
                  filter(
                    "sort",
                    event.target.value,
                  )
                }
              >
                <option value="newest">
                  Newest
                </option>
                <option value="price_asc">
                  Price / kg: low to high
                </option>
                <option value="price_desc">
                  Price / kg: high to low
                </option>
              </select>
            </label>
          </div>

          {bulk && (
            <div className="bh-bulk-note">
              <strong>
                More rice, clearer savings.
              </strong>

              <p>
                Select a larger pack to see its
                quoted price. Eligible savings
                are checked again against the
                combined quantity in your cart.
              </p>

              <button
                className="bh-inline-button"
                onClick={() =>
                  filter("bulk", "")
                }
              >
                Dismiss
              </button>
            </div>
          )}

          {(category || search || inStock) && (
            <div className="bh-active-filters">
              <span>Filtered view</span>

              <button
                className="bh-inline-button"
                onClick={() =>
                  setParams(
                    sort === "newest"
                      ? {}
                      : { sort },
                    {
                      preventScrollReset: true,
                    },
                  )
                }
              >
                Clear filters
              </button>
            </div>
          )}

          <ErrorBox error={error} />

          {error ? (
            <button
              className="button secondary"
              onClick={() =>
                setRevision(
                  (value) => value + 1,
                )
              }
            >
              Retry catalog
            </button>
          ) : loading ? (
            <div
              className="bh-product-grid"
              aria-busy="true"
              aria-label="Loading products"
            >
              {Array.from(
                { length: LIMIT },
                (_, index) => (
                  <div
                    className="bh-skeleton"
                    key={index}
                  >
                    <div />
                    <span />
                    <span />
                    <span />
                  </div>
                ),
              )}
            </div>
          ) : products.length ? (
            <div className="bh-product-grid">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No rice on this shelf."
              link={null}
            >
              Try another variety or clear your
              filters.
            </EmptyState>
          )}

          {!loading &&
            !error &&
            (meta?.total > 0 || page > 1) && (
              <nav
                className="bh-pagination"
                aria-label="Catalog pages"
              >
                <button
                  className="button secondary small"
                  disabled={page <= 1}
                  onClick={() =>
                    filter(
                      "page",
                      String(page - 1),
                    )
                  }
                >
                  <ChevronLeft size={17} />
                  Previous
                </button>

                <span>
                  Page {page} of{" "}
                  {Math.max(page, pages)}
                </span>

                <button
                  className="button secondary small"
                  disabled={page >= pages}
                  onClick={() =>
                    filter(
                      "page",
                      String(page + 1),
                    )
                  }
                >
                  Next
                  <ChevronRight size={17} />
                </button>
              </nav>
            )}

          <p className="bh-catalog-footnote">
            Sample prices. Photos show supplier
            packaging; available repack sizes are
            listed separately. Final prices and
            stock are checked at checkout.
          </p>
        </div>
      </section>

      <section
        className="bh-order-guide"
        id="how-it-works"
      >
        <div>
          <span className="bh-kicker">
            FROM SHELF TO CHECKOUT
          </span>

          <h2>
            Your next rice run,
            <br />
            in three steps.
          </h2>
        </div>

        <ol>
          <li>
            <b>01</b>

            <div>
              <strong>Choose your rice</strong>
              <p>
                Compare varieties, pack sizes
                and prices.
              </p>
            </div>
          </li>

          <li>
            <b>02</b>

            <div>
              <strong>Review & pay</strong>
              <p>
                Sign in, add delivery details
                and try Maya sandbox checkout.
              </p>
            </div>
          </li>

          <li>
            <b>03</b>

            <div>
              <strong>Follow your order</strong>
              <p>
                View payment and fulfillment
                updates in My orders.
              </p>
            </div>
          </li>
        </ol>
      </section>
    </div>
  );
}