import { Children, useId, useRef, useState } from "react";
import {
  ClipboardList,
  Package,
  Scale,
  Ticket,
} from "lucide-react";

const tabs = [
  {
    key: "orders",
    label: "Orders",
    icon: ClipboardList,
    child: 2,
  },
  {
    key: "products",
    label: "Products",
    icon: Package,
    child: 0,
  },
  {
    key: "inventory",
    label: "Inventory",
    icon: Scale,
    child: 3,
  },
  {
    key: "coupons",
    label: "Coupons",
    icon: Ticket,
    child: 1,
  },
];

export function AdminWorkspace({ children }) {
  const [active, setActive] = useState(0);
  const prefix = useId();
  const buttons = useRef([]);
  const panels = Children.toArray(children);

  function move(event, index) {
    let next;

    if (event.key === "ArrowRight") {
      next = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      next = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = tabs.length - 1;
    } else {
      return;
    }

    event.preventDefault();
    setActive(next);
    buttons.current[next]?.focus();
  }

  return (
    <div className="bh-workspace">
      <div
        className="bh-workspace-tabs"
        role="tablist"
        aria-label="Store management"
      >
        {tabs.map(({ key, label, icon: Icon }, index) => (
          <button
            type="button"
            role="tab"
            key={key}
            id={`${prefix}-${key}-tab`}
            aria-controls={`${prefix}-${key}-panel`}
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            onClick={() => setActive(index)}
            onKeyDown={(event) => move(event, index)}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tabs.map(({ key, child }, index) => (
        <section
          className="bh-workspace-panel"
          key={key}
          id={`${prefix}-${key}-panel`}
          role="tabpanel"
          aria-labelledby={`${prefix}-${key}-tab`}
          tabIndex={0}
          hidden={active !== index}
        >
          {panels[child]}
        </section>
      ))}
    </div>
  );
}