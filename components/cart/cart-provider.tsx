'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useStore } from 'zustand';
import { cartLineKey, cartStore, hydrateCart } from '@/lib/cart-store';
import {
  cartQuoteView,
  createQuoteController,
} from '@/lib/cart-quote-controller';
import { useCart } from './use-cart';

type QuoteController = ReturnType<typeof createQuoteController>;
const CartQuoteContext = createContext<QuoteController | null>(null);

function refreshLiveCart(controller: QuoteController) {
  const { items, discountCode, hydrated } = cartStore.getState();
  if (hydrated) controller.schedule({ items, ...(items.length && discountCode ? { discountCode } : {}) });
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useCart((state) => state.items);
  const discountCode = useCart((state) => state.discountCode);
  const hydrated = useCart((state) => state.hydrated);
  const request = useMemo(
    () => ({ items, ...(discountCode ? { discountCode } : {}) }),
    [items, discountCode],
  );
  const [controller] = useState(() =>
    createQuoteController(undefined, 250, (quotation) => {
      cartStore.getState().rememberDetails(
        Object.fromEntries(
          quotation.items.map((line) => [
            cartLineKey(line),
            {
              ...line.presentation,
              contents:
                line.type === 'bundle'
                  ? line.options.map(({ name, optionKey, quantity }) => ({
                      name,
                      optionKey,
                      quantity,
                    }))
                  : undefined,
            },
          ]),
        ),
      );
    }),
  );
  const quote = useStore(controller.state);

  useEffect(() => {
    void hydrateCart();
  }, []);
  useEffect(() => {
    if (hydrated) controller.schedule(request);
    return () => controller.cancel();
  }, [controller, request, hydrated]);

  useEffect(() => {
    if (!hydrated || !items.length) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') refreshLiveCart(controller);
    };
    const interval = setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [controller, request, hydrated, items.length]);

  useEffect(() => {
    if (!quote.quotation) return;
    const now = Date.now();
    const expiries = quote.quotation.items.flatMap((line) =>
      line.discount?.expiresAt && line.discount.expiresAt > now
        ? [line.discount.expiresAt]
        : [],
    );
    if (!expiries.length) return;
    const timeout = setTimeout(
      () => refreshLiveCart(controller),
      Math.max(
        5_000,
        Math.min(2_147_483_647, Math.min(...expiries) - now + 1),
      ),
    );
    return () => clearTimeout(timeout);
  }, [quote.quotation, controller]);

  return (
    <CartQuoteContext.Provider value={controller}>
      {children}
    </CartQuoteContext.Provider>
  );
}

export function useCartQuote() {
  const controller = useContext(CartQuoteContext);
  if (!controller) throw new Error('CartProvider is required.');
  const state = useStore(controller.state);
  const items = useCart((cart) => cart.items);
  const discountCode = useCart((cart) => cart.discountCode);
  const hydrated = useCart((cart) => cart.hydrated);
  const request = { items, ...(discountCode ? { discountCode } : {}) };
  return {
    ...state,
    ...cartQuoteView(state, request, hydrated),
    retry: () => controller.schedule(request),
  };
}
