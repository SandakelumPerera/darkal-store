import type { StoreApi } from 'zustand';
import { cartLineKey, type CartDetails, type CartSelection, type CartState } from '@/lib/cart-store';

export function insertCartSelection(
  store: StoreApi<CartState>, selection: CartSelection, details?: CartDetails, openNewLine = true,
) {
  const cart = store.getState();
  const normalized = selection.type === 'product'
    ? { ...selection, productId: selection.productId.toLowerCase() }
    : { ...selection, offerId: selection.offerId.toLowerCase() };
  const key = cartLineKey(normalized);
  const existed = cart.items.some((item) => cartLineKey(item) === key);
  const added = selection.type === 'product'
    ? cart.addProduct(selection.productId, selection.optionKey, selection.quantity, details)
    : cart.addBundle(selection.offerId, selection.quantity, details);
  if (added && !existed && openNewLine) store.getState().setOpen(true);
  return added;
}
