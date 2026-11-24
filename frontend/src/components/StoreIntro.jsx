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
          <span className="bh-kicker">
            THE BIGASHUB COLLECTION
          </span>

          <h1 id="store-title">
            Good rice.
            <br />
            Everyday essential.
          </h1>
        </div>

        <div className="bh-store-copy">
          <p>
            For family dinners, a full pantry, or your next big
            gathering. Find your rice and choose a pack that fits.
          </p>

          <Link
            className="bh-finder-link"
            to="/rice-assistant"
          >
            <Sparkles size={19} aria-hidden="true" />
            Find rice for your budget
            <ArrowUpRight size={19} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="bh-variety-bar">
        <span>Shop by variety</span>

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