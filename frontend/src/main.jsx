import React, {
  Component,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  useLocation,
} from "react-router-dom";

import { AppProvider } from "./context/AppContext";
import { Layout, EmptyState } from "./components/Layout";
import { StorePreview } from "./components/AdminLayout";

import "./admin-orders.css";
import "./rice-assistant.css";
import "./styles.css";
import "./retail.css";
import "./professional.css";
import "./storefront.css";
import "./toast.css";

function loadPage(loader, exportName) {
  return lazy(async () => {
    const module = await loader();

    return {
      default: module[exportName],
    };
  });
}

const ShopPage = loadPage(
  () => import("./pages/ShopPage.jsx"),
  "ShopPage",
);

const ProductPage = loadPage(
  () => import("./pages/ProductPage.jsx"),
  "ProductPage",
);

const CartPage = loadPage(
  () => import("./pages/CartPage.jsx"),
  "CartPage",
);

const AuthPage = loadPage(() => import("./pages/AuthPage.jsx"), "AuthPage");

const AccountPage = loadPage(
  () => import("./pages/AccountPages.jsx"),
  "AccountPage",
);

const CheckoutPage = loadPage(
  () => import("./pages/CheckoutPage.jsx"),
  "CheckoutPage",
);

const OrdersPage = loadPage(
  () => import("./pages/OrdersPage.jsx"),
  "OrdersPage",
);

const OrderDetailPage = loadPage(
  () => import("./pages/OrderDetailPage.jsx"),
  "OrderDetailPage",
);

const AdminPage = loadPage(
  () => import("./pages/AdminPage.jsx"),
  "AdminPage",
);

const RiceAssistantPage = loadPage(
  () => import("./pages/RiceAssistantPage.jsx"),
  "RiceAssistantPage",
);

class PageErrorBoundary extends Component {
  state = {
    failed: false,
  };

  static getDerivedStateFromError() {
    return {
      failed: true,
    };
  }

  render() {
    if (this.state.failed) {
      return (
        <div
          className="page-width loading-page"
          role="alert"
        >
          <h1>We couldn’t open this page.</h1>

          <p>Reload to try loading it again.</p>

          <button
            className="button"
            onClick={() =>
              window.location.reload()
            }
          >
            Reload page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

function PageContent() {
  const { pathname } = useLocation();

  return (
    <PageErrorBoundary key={pathname}>
      <Suspense
        fallback={
          <div
            className="page-width loading-page"
            role="status"
            style={{ minHeight: "60vh" }}
          >
            Opening page…
          </div>
        }
      >
        <Outlet />
      </Suspense>
    </PageErrorBoundary>
  );
}

createRoot(
  document.getElementById("root"),
).render(
  <BrowserRouter>
    <AppProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route element={<PageContent />}>
            <Route index element={<ShopPage />} />

<Route
  path="store-preview"
  element={
    <StorePreview>
      <ShopPage />
    </StorePreview>
  }
/>

            <Route
              path="rice/:id"
              element={<ProductPage />}
            />

            <Route
              path="cart"
              element={<CartPage />}
            />

            <Route
              path="checkout"
              element={<CheckoutPage />}
            />

            <Route
              path="login"
              element={<AuthPage />}
            />

            <Route
              path="register"
              element={<AuthPage register />}
            />

            <Route
              path="account"
              element={<AccountPage />}
            />

            <Route
              path="orders"
              element={<OrdersPage />}
            />

            <Route
              path="orders/:id"
              element={<OrderDetailPage />}
            />

            <Route
              path="admin"
              element={<AdminPage />}
            />

            <Route
              path="rice-assistant"
              element={<RiceAssistantPage />}
            />

            <Route
              path="*"
              element={
                <EmptyState title="This page wandered off.">
                  Let’s get you back to the rice
                  collection.
                </EmptyState>
              }
            />
          </Route>
        </Route>
      </Routes>
    </AppProvider>
  </BrowserRouter>,
);