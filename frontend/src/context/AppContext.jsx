import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { api, resetToken } from "../api/client";
import { useCartEditor } from "./useCartEditor";
const Context = createContext(null);
export function AppProvider({ children }) {
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false),
    [cart, storeCart] = useState(null),
    [notice, setNotice] = useState(""),
    [online, setOnline] = useState(navigator.onLine);

  const setCart = useCallback((value) => {
    storeCart((current) => {
      const next =
        typeof value === "function" ? value(current) : value;

      if (
        current &&
        next &&
        current.id === next.id &&
        current.version > next.version
      ) {
        return current;
      }

      return next;
    });
  }, []);

  const cartEditor = useCartEditor({
    cart,
    setCart,
    online,
  });
  useEffect(() => {
    api("/auth/me")
      .then((r) => setUser(r.data))
      .catch(() => {})
      .finally(() => setReady(true));
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  useEffect(() => {
    const expired = () => {
      if (!user) return;
      setUser(null);
      setCart(null);
      resetToken();
      setNotice("Your session expired. Please sign in again.");
    };
    window.addEventListener("bigashub:session-expired", expired);
    return () => window.removeEventListener("bigashub:session-expired", expired);
  }, [user]);
  const refreshCart = useCallback(async () => {
    if (!user || user.role === "admin") {
      setCart(null);
      return;
    }
    try {
      const r = await api("/cart");
      setCart(r.data);
    } catch (e) {
      if (e.status === 401) {
        setUser(null);
        setCart(null);
      } else throw e;
    }
  }, [user]);
  useEffect(() => {
    refreshCart().catch(() => {});
  }, [refreshCart]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);
  async function authenticate(mode, body) {
    const r = await api("/auth/" + mode, { method: "POST", body });
    resetToken();
    setUser(r.data.user);
    return r.data.user;
  }
  async function logout() {
    await api("/auth/logout", { method: "POST" });
    resetToken();
    setUser(null);
    setCart(null);
  }
  async function add(packOptionId, quantity) {
    if (user?.role === "admin") {
      const e = new Error(
        "Use a customer account to place orders.",
      );

      e.status = 403;
      throw e;
    }
    if (!user) {
      const e = new Error("Sign in to save rice to your cart.");
      e.status = 401;
      throw e;
    }
    const r = await api("/cart/items", {
      method: "POST",
      body: { packOptionId, quantity },
    });
    setCart(r.data);
    setNotice("Rice added to your cart.");
  }
  return (
    <Context.Provider
      value={{
        user,
        ready,
        cart,
        cartEditor,
        setCart,
        refreshCart,
        authenticate,
        logout,
        add,
        notice,
        setNotice,
        online,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useApp = () => useContext(Context);
