'use client';

import { useStore } from 'zustand';
import { cartStore, type CartState } from '@/lib/cart-store';

export function useCart<T>(selector: (state: CartState) => T) {
  return useStore(cartStore, selector);
}
