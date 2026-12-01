import { Link } from "react-router-dom";
import { ArrowUpRight, Sparkles } from "lucide-react";

export function StoreIntro({ categories, selected, onSelect }) {
  return (
    <section
      className="bh-store-intro"
      aria-labelledby="store-title"
    >
      <div className="bh-store-heading">
        <div>
          <h1 id="store-title">Rice catalog</h1>

          <p className="bh-store-subtitle">
            Compare varieties, prices and pack sizes.
          </p>
        </div>

        <Link
          className="bh-finder-link"
          to="/rice-assistant"
        >
          <Sparkles size={17} aria-hidden="true" />
          Open rice finder
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>

      <div className="bh-variety-bar">
        <span>Rice varieties</span>

        <div
          className="bh-variety-options"
          role="group"
          aria-label="Rice variety"
        >
          <button
            type="button"
            aria-pressed={!selected}
            onClick={() => onSelect("")}
          >
            All rice
          </button>

          {categories.map((category) => (
            <button
              type="button"
              key={category.id}
              aria-pressed={selected === category.id}
              onClick={() => onSelect(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}