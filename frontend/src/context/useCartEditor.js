import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";

const quantity = (text) => {
  if (!/^\d+$/.test(String(text))) return null;

  const value = Number(text);

  return Number.isInteger(value) && value >= 1 && value <= 1000
    ? value
    : null;
};

export function useCartEditor(options) {
  const latest = useRef(options);
  latest.current = options;

  const drafts = useRef({});
  const deleting = useRef({});
  const queue = useRef(new Map());
  const active = useRef(null);
  const running = useRef(false);
  const mounted = useRef(false);
  const timer = useRef(null);
  const revision = useRef(0);

  const status = useRef({
    error: "",
    needsRefresh: false,
  });

  const [view, setView] = useState({
    drafts: {},
    deleting: {},
    saving: false,
    error: "",
    needsRefresh: false,
  });

  function publish() {
    if (!mounted.current) return;

    setView({
      ...status.current,
      drafts: { ...drafts.current },
      deleting: { ...deleting.current },
      saving: running.current,
    });
  }

  function applyCart(data) {
    latest.current.setCart((current) => {
      if (
        !current ||
        current.id !== data.id ||
        current.version > data.version
      ) {
        return current;
      }

      return data;
    });
  }

  async function readCart() {
    const result = await api("/cart", {
      signal: AbortSignal.timeout(30000),
    });

    applyCart(result.data);
  }

  function schedule() {
    clearTimeout(timer.current);

    if (running.current || !queue.current.size) return;

    const due = Math.min(
      ...Array.from(queue.current.values(), (item) => item.due),
    );

    timer.current = setTimeout(
      drain,
      Math.max(0, due - Date.now()),
    );
  }

  async function drain() {
    if (running.current) return;

    running.current = true;
    publish();

    try {
      while (queue.current.size) {
        const command = [...queue.current.values()].sort(
          (a, b) => a.due - b.due,
        )[0];

        if (command.due > Date.now()) break;

        queue.current.delete(command.id);
        active.current = command;

        try {
          if (!latest.current.online || !navigator.onLine) {
            throw new Error("Reconnect to update your basket.");
          }

          if (latest.current.cart?.id !== command.cartId) {
            continue;
          }

          const result = await api("/cart/items/" + command.id, {
            method: command.remove ? "DELETE" : "PATCH",
            body: command.remove
              ? undefined
              : { quantity: command.quantity },
            signal: AbortSignal.timeout(30000),
          });

          if (result) {
            applyCart(result.data);
          } else {
            await readCart();
          }
        } catch (error) {
          if (latest.current.cart?.id === command.cartId) {
            const newer =
              drafts.current[command.id]?.revision >
              command.revision;

            if (!newer) {
              status.current.error =
                error.message || "Your basket could not be updated.";
            }

            status.current.needsRefresh = true;

            if (latest.current.online && navigator.onLine) {
              try {
                await readCart();
                status.current.needsRefresh = false;
              } catch {
                // Checkout stays blocked until a fresh read succeeds.
              }
            }
          }
        } finally {
          if (
            drafts.current[command.id]?.revision ===
            command.revision
          ) {
            delete drafts.current[command.id];
          }

          if (command.remove) {
            delete deleting.current[command.id];
          }

          active.current = null;
          publish();
        }
      }
    } finally {
      running.current = false;
      publish();
      schedule();
    }
  }

  function edit(item, text, immediate = false) {
    if (!latest.current.online || deleting.current[item.id]) {
      return;
    }

    status.current.error = "";

    const next = {
      text,
      revision: ++revision.current,
    };

    drafts.current[item.id] = next;

    const count = quantity(text);

    if (count === null) {
      queue.current.delete(item.id);
    } else {
      queue.current.set(item.id, {
        id: item.id,
        cartId: latest.current.cart.id,
        quantity: count,
        revision: next.revision,
        due: Date.now() + (immediate ? 0 : 400),
      });
    }

    publish();
    schedule();
  }

  function step(item, direction) {
    const current =
      quantity(drafts.current[item.id]?.text ?? item.quantity) ??
      item.quantity;

    edit(
      item,
      String(Math.min(1000, Math.max(1, current + direction))),
    );
  }

  function cancel(item) {
    queue.current.delete(item.id);

    const saving = active.current;

    if (saving?.id === item.id && !saving.remove) {
      drafts.current[item.id] = {
        text: String(saving.quantity),
        revision: saving.revision,
      };
    } else {
      delete drafts.current[item.id];
    }

    publish();
    schedule();
  }

  function commit(item) {
    const draft = drafts.current[item.id];

    if (!draft) return;

    const count = quantity(draft.text);

    if (count === null) {
      cancel(item);
      status.current.error =
        "Enter a whole pack quantity from 1 to 1000.";
      publish();
      return;
    }

    if (
      active.current?.id === item.id &&
      active.current.revision === draft.revision
    ) {
      return;
    }

    const pending = queue.current.get(item.id);

    if (pending) {
      pending.due = Date.now();
    } else {
      edit(item, String(count), true);
    }

    schedule();
  }

  function remove(item) {
    if (!latest.current.online || deleting.current[item.id]) {
      return;
    }

    status.current.error = "";
    delete drafts.current[item.id];
    deleting.current[item.id] = true;

    queue.current.set(item.id, {
      id: item.id,
      cartId: latest.current.cart.id,
      remove: true,
      revision: ++revision.current,
      due: Date.now(),
    });

    publish();
    schedule();
  }

  async function refresh() {
    if (running.current || !latest.current.online) return;

    running.current = true;
    publish();

    try {
      await readCart();
      status.current = {
        error: "",
        needsRefresh: false,
      };
    } catch (error) {
      status.current = {
        error: error.message,
        needsRefresh: true,
      };
    } finally {
      running.current = false;
      publish();
      schedule();
    }
  }

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;

      for (const command of queue.current.values()) {
        command.due = Date.now();
      }

      clearTimeout(timer.current);
      void drain();
    };
  }, []);

  useEffect(() => {
    queue.current.clear();
    drafts.current = {};
    deleting.current = {};
    status.current = {
      error: "",
      needsRefresh: false,
    };

    clearTimeout(timer.current);
    publish();
  }, [options.cart?.id]);

  const items = (options.cart?.items || []).map((item) => ({
    ...item,
    quantity:
      quantity(view.drafts[item.id]?.text ?? item.quantity) ??
      item.quantity,
    quantityInput:
      view.drafts[item.id]?.text ?? String(item.quantity),
  }));

  return {
    ...view,
    items,
    edit,
    step,
    commit,
    cancel,
    remove,
    refresh,
    pending:
      view.saving ||
      Object.keys(view.drafts).length > 0 ||
      Object.keys(view.deleting).length > 0,
    invalid: Object.values(view.drafts).some(
      (draft) => quantity(draft.text) === null,
    ),
  };
}