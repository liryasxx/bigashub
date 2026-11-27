import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  useLocation,
  useSearchParams,
} from "react-router-dom";

import {
  ChartNoAxesCombined, ClipboardList, History, Package, Scale, Ticket, Webhook,
} from "lucide-react";

const WorkspaceContext = createContext(null);

export const useAdminWorkspace = () =>
  useContext(WorkspaceContext);

const tabs = [
  {
    key: "overview",
    label: "Overview",
    icon: ChartNoAxesCombined,
    child: 4,
  },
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
  { key: "webhooks", label: "Webhook events", icon: Webhook, child: 5 },
{ key: "activity", label: "Activity log", icon: History, child: 6 },
];

export function AdminWorkspace({ children }) {
  const [active, setActive] = useState(0);
  const [orderRequest, setOrderRequest] = useState(null);

  const [params] = useSearchParams();
  const location = useLocation();
  const linkedOrder = params.get("order");

  const prefix = useId();
  const buttons = useRef([]);
  const panels = Children.toArray(children);

  const openTab = useCallback((key) => {
    const index = tabs.findIndex((tab) => tab.key === key);

    if (index >= 0) {
      setActive(index);
      buttons.current[index]?.focus();
    }
  }, []);

  const openOrder = useCallback(
    (order) => {
      setOrderRequest({
        id: order.id,
        orderNumber: order.orderNumber,
      });

      openTab("orders");
    },
    [openTab],
  );

  useEffect(() => {
    if (
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        linkedOrder || "",
      )
    ) {
      openOrder({ id: linkedOrder });
    }
  }, [linkedOrder, location.key, openOrder]);

  const context = useMemo(
    () => ({
      activeKey: tabs[active].key,
      openTab,
      openOrder,
    }),
    [active, openTab, openOrder],
  );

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
    <WorkspaceContext.Provider value={context}>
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
            {key === "orders" &&
            isValidElement(panels[child])
              ? cloneElement(panels[child], {
                  requestedOrder: orderRequest,
                })
              : panels[child]}
          </section>
        ))}
      </div>
    </WorkspaceContext.Provider>
  );
}