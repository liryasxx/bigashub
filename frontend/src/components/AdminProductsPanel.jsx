import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Pencil,
  RefreshCw,
  X,
  Image,
} from "lucide-react";

import { api, kg, money } from "../api/client";
import { useApp } from "../context/AppContext";
import { ErrorBox } from "./Layout";
import { AdminDeleteButton } from "./AdminDeleteButton";

import "../admin-products.css";

const WEIGHTS = [1000, 5000, 25000, 50000];

const blank = () => ({
  sku: "",
  name: "",
  categoryId: "",
  description: "",
  imageUrl: "",
  price: "",
  active: true,
  packWeights: [1000, 5000, 25000, 50000],
});

const validPhoto = (value) =>
  /^\/images\/rice\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(value);

export function AdminProductsPanel({ onChanged }) {
  const { user, online, setNotice } = useApp();

  const [query, setQuery] = useState({
    search: "",
    active: "",
    page: 1,
  });

  const [search, setSearch] = useState("");
  const [result, setResult] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editor, setEditor] = useState(null);
  const [editorError, setEditorError] = useState("");
  const [failedPhoto, setFailedPhoto] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  const submitting = useRef(false);
  const nameInput = useRef(null);

  useEffect(() => {
    if (!online || user?.role !== "admin") return;

    const controller = new AbortController();
    let disposed = false;

    const params = new URLSearchParams({
      page: String(query.page),
      limit: "10",
    });

    if (query.search) params.set("search", query.search);
    if (query.active) params.set("active", query.active);

    setLoading(true);
    setError("");

    Promise.all([
      api("/admin/products?" + params, {
        signal: controller.signal,
      }),
      api("/admin/products/categories", {
        signal: controller.signal,
      }),
    ])
      .then(([products, groups]) => {
        if (disposed) return;

        const pages = Math.max(
          1,
          Math.ceil(products.meta.total / products.meta.limit),
        );

        if (query.page > pages) {
          setQuery((current) => ({
            ...current,
            page: pages,
          }));
          return;
        }

        setResult(products);
        setCategories(groups.data);
      })
      .catch((error) => {
        if (!disposed && error.name !== "AbortError") {
          setError(error.message);
          setResult(null);
        }
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [
    query,
    revision,
    online,
    user?.id,
    user?.role,
  ]);

  useEffect(() => {
    if (editor) nameInput.current?.focus();
  }, [editor?.id, Boolean(editor)]);

  function open(product) {
    setEditorError("");
    setFailedPhoto("");

    setEditor(
      product
        ? {
            id: product.id,
            expectedVersion: product.version,
            sku: product.sku,
            name: product.name,
            categoryId: product.categoryId,
            description: product.description,
            imageUrl: product.imageUrl || "",
            price: (
              product.basePriceCentavosPerKg / 100
            ).toFixed(2),
            active: product.active,
            packWeights: product.packOptions
              .filter((pack) => pack.active)
              .map((pack) => pack.weightGrams),
          }
        : {
            ...blank(),
            categoryId: categories[0]?.id || "",
          },
    );
  }

  function update(event) {
    const { name, value, type, checked } = event.target;

    setEditor((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function save(event) {
    event.preventDefault();

    if (submitting.current || !online || !editor) return;

    const parts = editor.price.match(
      /^(\d+)(?:\.(\d{1,2}))?$/,
    );

    const cents = parts
      ? Number(parts[1]) * 100 +
        Number((parts[2] || "").padEnd(2, "0"))
      : NaN;

    if (
      !Number.isSafeInteger(cents) ||
      cents < 1 ||
      cents > 1000000
    ) {
      setEditorError(
        "Enter a price from ₱0.01 to ₱10,000.00, with at most two decimal places.",
      );
      return;
    }

    if (!editor.packWeights.length) {
      setEditorError("Select at least one pack size.");
      return;
    }

    submitting.current = true;
    setBusy(true);
    setEditorError("");

    try {
      await api(
        "/admin/products" +
          (editor.id ? "/" + editor.id : ""),
        {
          method: editor.id ? "PUT" : "POST",
          body: {
            sku: editor.sku.trim(),
            name: editor.name.trim(),
            categoryId: editor.categoryId,
            description: editor.description.trim(),
            imageUrl: editor.imageUrl.trim(),
            basePriceCentavosPerKg: cents,
            active: editor.active,
            packWeights: editor.packWeights,
            ...(editor.id
              ? { expectedVersion: editor.expectedVersion }
              : {}),
          },
        },
      );

      setNotice(
        editor.id
          ? "Rice product updated."
          : "Rice created. Add its stock through Rice inventory below.",
      );

      setEditor(null);
      setSearch("");

      setQuery({
        search: "",
        active: "",
        page: 1,
      });

      setRevision((value) => value + 1);
      onChanged?.();
    } catch (error) {
      setEditorError(
        error.details?.length
          ? error.details
              .map((issue) => issue.message)
              .join(" ")
          : error.message,
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const pages = Math.max(
    1,
    Math.ceil((result?.meta.total || 0) / 10),
  );

  return (
    <section
      className="bh-products-panel"
      aria-labelledby="products-title"
    >
      <header className="bh-products-heading">
        <div>
          <span className="bh-products-kicker">
            CATALOG MANAGEMENT
          </span>

          <h2 id="products-title">Rice products</h2>
          <p>Manage the rice your customers can shop.</p>
        </div>

        <div className="bh-products-actions">
          <button
            className="button secondary small"
            disabled={
              !online || loading || busy || Boolean(editor)
            }
            onClick={() => setRevision((value) => value + 1)}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>

          <button
            className="button small"
            disabled={
              !online ||
              loading ||
              busy ||
              Boolean(editor) ||
              !categories.length
            }
            onClick={() => open()}
          >
            <Plus size={17} aria-hidden="true" />
            Add rice
          </button>
        </div>
      </header>

      {!online && (
        <p className="checkout-info" role="status">
          Reconnect to load or change products.
        </p>
      )}

      <ErrorBox error={error} />

      {editor && (
        <section
          className="bh-products-editor"
          aria-labelledby="product-editor-title"
        >
          <div className="bh-products-editor-heading">
            <h3 id="product-editor-title">
              {editor.id
                ? "Edit rice product"
                : "Add rice product"}
            </h3>

            <button
              type="button"
              className="icon-button"
              aria-label="Close product editor"
              disabled={busy}
              onClick={() => setEditor(null)}
            >
              <X size={20} />
            </button>
          </div>

          <ErrorBox error={editorError} />

          <form onSubmit={save} aria-busy={busy}>
            <fieldset disabled={busy || !online}>
              <legend className="sr-only">
                Rice product details
              </legend>

              <div className="bh-products-fields">
                <label>
                  Product name
                  <input
                    ref={nameInput}
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    value={editor.name}
                    onChange={update}
                  />
                </label>

                <label>
                  SKU
                  <input
                    name="sku"
                    required
                    minLength={2}
                    maxLength={40}
                    pattern="[A-Za-z0-9][A-Za-z0-9_-]+"
                    placeholder="RICE-021"
                    value={editor.sku}
                    onChange={update}
                  />
                </label>

                <label>
                  Category
                  <select
                    name="categoryId"
                    required
                    value={editor.categoryId}
                    onChange={update}
                  >
                    <option value="">
                      Choose a category
                    </option>

                    {categories.map((category) => (
                      <option
                        key={category.id}
                        value={category.id}
                      >
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Price per kilogram (₱)
                  <input
                    name="price"
                    inputMode="decimal"
                    required
                    pattern="[0-9]+([.][0-9]{1,2})?"
                    placeholder="58.00"
                    value={editor.price}
                    onChange={update}
                  />
                </label>
              </div>

              <label>
                Description
                <textarea
                  name="description"
                  required
                  minLength={3}
                  maxLength={3000}
                  rows={3}
                  value={editor.description}
                  onChange={update}
                />
              </label>

              <div className="bh-products-photo-row">
                <label>
                  Photo path
                  <input
                    name="imageUrl"
                    maxLength={500}
                    placeholder="/images/rice/products/rice-001.jpg"
                    value={editor.imageUrl}
                    onChange={update}
                  />

                  <small>
                    Use a matching photo from
                    frontend/public/images/rice/. Leave empty
                    for the category grain photo.
                  </small>
                </label>

                <div className="bh-products-photo">
                  {validPhoto(editor.imageUrl) &&
                  failedPhoto !== editor.imageUrl ? (
                    <img
                      src={editor.imageUrl}
                      alt="Selected rice product preview"
                      width={90}
                      height={90}
                      onError={() =>
                        setFailedPhoto(editor.imageUrl)
                      }
                    />
                  ) : (
                    <span>
                      <Image
                        size={22}
                        aria-hidden="true"
                      />

                      {editor.imageUrl
                        ? "Check photo path"
                        : "Category photo"}
                    </span>
                  )}
                </div>
              </div>

              <fieldset className="bh-products-packs">
                <legend>Available pack sizes</legend>

                {WEIGHTS.map((weight) => (
                  <label key={weight}>
                    <input
                      type="checkbox"
                      checked={editor.packWeights.includes(
                        weight,
                      )}
                      onChange={(event) => {
                        const checked = event.target.checked;

                        setEditor((current) => ({
                          ...current,
                          packWeights: checked
                            ? [
                                ...current.packWeights,
                                weight,
                              ].sort((a, b) => a - b)
                            : current.packWeights.filter(
                                (value) => value !== weight,
                              ),
                        }));
                      }}
                    />

                    {weight / 1000} kg
                  </label>
                ))}
              </fieldset>

              <label className="bh-products-active">
                <input
                  type="checkbox"
                  name="active"
                  checked={editor.active}
                  onChange={update}
                />
                Active in the storefront
              </label>

              <p className="bh-products-help">
                Inactive rice is hidden from shopping.
                Existing orders keep their original details.
              </p>

              {!editor.id && (
                <p className="bh-products-help">
                  New rice starts with zero stock.
                  Standard bulk savings apply: 2% from
                  25 kg and 4% from 50 kg.
                </p>
              )}

              <div className="bh-products-save">
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setEditor(null)}
                >
                  Cancel
                </button>

                <button
                  className="button"
                  type="submit"
                >
                  {busy
                    ? "Saving…"
                    : editor.id
                      ? "Save changes"
                      : "Create rice product"}
                </button>
              </div>
            </fieldset>
          </form>
        </section>
      )}

      <form
        className="bh-products-filters"
        onSubmit={(event) => {
          event.preventDefault();

          setQuery((current) => ({
            ...current,
            search: search.trim(),
            page: 1,
          }));
        }}
      >
        <label>
          Product name or SKU
          <input
            type="search"
            maxLength={120}
            placeholder="Search rice products"
            value={search}
            disabled={!online || busy}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </label>

        <label>
          Visibility
          <select
            value={query.active}
            disabled={!online || busy}
            onChange={(event) =>
              setQuery((current) => ({
                ...current,
                active: event.target.value,
                page: 1,
              }))
            }
          >
            <option value="">All products</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </label>

        <button
          className="button secondary"
          disabled={!online || busy}
        >
          Search
        </button>
      </form>

      {!online ? null : loading ? (
        <p className="bh-products-message" role="status">
          Loading products…
        </p>
      ) : !result ? (
        <p className="bh-products-message">
          Could not load the catalog. Use Refresh to try again.
        </p>
      ) : !result.data.length ? (
        <p className="bh-products-message">
          No rice products match this search.
        </p>
      ) : (
        <div className="bh-products-list">
          {result.data.map((product) => (
            <article
              className="bh-products-row"
              key={product.id}
            >
              <div className="bh-products-name">
                <strong>{product.name}</strong>

                <span>
                  {product.sku} · {product.categoryName}
                </span>

                <small>
                  {product.packOptions
                    .filter((pack) => pack.active)
                    .map(
                      (pack) =>
                        pack.weightGrams / 1000 + " kg",
                    )
                    .join(" / ")}
                </small>
              </div>

              <div className="bh-products-price">
                <strong>
                  {money(product.basePriceCentavosPerKg)}
                  {" / kg"}
                </strong>

                <span>
                  {kg(product.availableGrams)} available
                </span>
              </div>

              <span
                className={
                  "bh-products-status" +
                  (product.active ? " is-active" : "")
                }
              >
                {product.active ? "Active" : "Inactive"}
              </span>

              <div className="bh-record-actions">
  <AdminDeleteButton
    kind="products"
    item={product}
    disabled={!online || busy || Boolean(editor)}
    onBusy={setBusy}
    onError={setError}
    onDeleted={() => {
      setRevision((value) => value + 1);
      onChanged?.();
    }}
  />

  <button
    type="button"
    className="button secondary small"
    disabled={!online || busy || Boolean(editor)}
    onClick={() => open(product)}
    aria-label={"Edit " + product.name}
  >
    <Pencil size={15} aria-hidden="true" />
    Edit
  </button>
</div>
            </article>
          ))}
        </div>
      )}

      {online && result && !loading && (
        <nav
          className="bh-products-pagination"
          aria-label="Product pages"
        >
          <span>
            {result.meta.total} products · Page{" "}
            {query.page} of {pages}
          </span>

          <div>
            <button
              className="button secondary small"
              disabled={busy || query.page <= 1}
              onClick={() =>
                setQuery((current) => ({
                  ...current,
                  page: current.page - 1,
                }))
              }
            >
              Previous
            </button>

            <button
              className="button secondary small"
              disabled={busy || query.page >= pages}
              onClick={() =>
                setQuery((current) => ({
                  ...current,
                  page: current.page + 1,
                }))
              }
            >
              Next
            </button>
          </div>
        </nav>
      )}
    </section>
  );
}