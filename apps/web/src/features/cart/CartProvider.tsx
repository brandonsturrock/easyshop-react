import type { Cart } from "@easyshop/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as cartApi from "./api";

interface CartContextValue {
  cart: Cart | undefined;
  itemCount: number;
  loading: boolean;
  addItem: (productId: string, quantity: number) => Promise<void>;
  updateItem: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  applyPromo: (promoCode: string) => Promise<void>;
  refresh: () => Promise<void>;
  /** Called by checkout once an order is placed — the server already emptied it. */
  clearLocal: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

/**
 * One cart in memory for the whole SPA, keyed server-side off the
 * x-easyshop-session header. Every mutation returns the recomputed cart, so
 * totals always come from cart-service and never from the browser.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    cartApi
      .fetchCart(controller.signal)
      .then(setCart)
      .catch(() => undefined)
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const refresh = useCallback(async () => {
    setCart(await cartApi.fetchCart());
  }, []);

  const addItem = useCallback(async (productId: string, quantity: number) => {
    setCart(await cartApi.addItem({ productId, quantity }));
  }, []);

  const updateItem = useCallback(async (productId: string, quantity: number) => {
    setCart(await cartApi.updateItem(productId, { quantity }));
  }, []);

  const removeItem = useCallback(async (productId: string) => {
    setCart(await cartApi.removeItem(productId));
  }, []);

  const applyPromo = useCallback(async (promoCode: string) => {
    setCart(await cartApi.applyPromo({ promoCode }));
  }, []);

  const clearLocal = useCallback(() => {
    setCart((current) =>
      current
        ? { ...current, lines: [], subtotal: 0, discount: 0, shipping: 0, tax: 0, total: 0 }
        : current,
    );
  }, []);

  const itemCount = useMemo(
    () => (cart?.lines ?? []).reduce((sum, line) => sum + line.quantity, 0),
    [cart],
  );

  const value = useMemo<CartContextValue>(
    () => ({ cart, itemCount, loading, addItem, updateItem, removeItem, applyPromo, refresh, clearLocal }),
    [cart, itemCount, loading, addItem, updateItem, removeItem, applyPromo, refresh, clearLocal],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
