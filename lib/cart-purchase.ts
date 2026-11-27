import { z } from 'zod';
import { cartLineKey } from '@/lib/cart-line-key';
import type { CartQuotationRequest } from '@/data/cart-quotation';

type Selection = CartQuotationRequest['items'][number];
export const lineHistorySchema = z.record(z.string(), z.strictObject({
  generation: z.uuid(), removed: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
}));
export type CartLineHistory = z.output<typeof lineHistorySchema>;
export type CartPurchase = { items: Selection[]; lineHistory: CartLineHistory; discountCode?: string };

export function reconcileLineHistory(previous: Selection[], next: Selection[], history: CartLineHistory): CartLineHistory {
  const before = new Map(previous.map((item) => [cartLineKey(item), item.quantity]));
  return Object.fromEntries(next.map((item) => {
    const key = cartLineKey(item);
    const entry = history[key];
    const removed = (entry?.removed ?? 0) + Math.max(0, (before.get(key) ?? 0) - item.quantity);
    return [key, entry && before.has(key) && Number.isSafeInteger(removed)
      ? { ...entry, removed } : { generation: crypto.randomUUID(), removed: 0 }];
  }));
}

export function restoreLineHistory(items: Selection[], input: unknown) {
  const parsed = lineHistorySchema.safeParse(input);
  const history = parsed.success ? parsed.data : {};
  return Object.fromEntries(items.map((item) => {
    const key = cartLineKey(item);
    return [key, history[key] ?? { generation: crypto.randomUUID(), removed: 0 }];
  }));
}

export function captureCartPurchase(state: CartPurchase): CartPurchase {
  return structuredClone({ items: state.items, lineHistory: state.lineHistory, discountCode: state.discountCode });
}

// Removal counters make cleanup idempotent, even after reload or remove-and-readd of the same SKU.
export function remainingAfterPurchase(items: Selection[], history: CartLineHistory, purchase: CartPurchase): Selection[] {
  const bought = new Map(purchase.items.map((item) => [cartLineKey(item), item.quantity]));
  return items.flatMap((item) => {
    const key = cartLineKey(item);
    const baseline = purchase.lineHistory[key];
    const current = history[key];
    if (!baseline || !current || baseline.generation !== current.generation) return [item];
    const remainingOriginal = Math.max(0, (bought.get(key) ?? 0) - Math.max(0, current.removed - baseline.removed));
    const quantity = Math.max(0, item.quantity - remainingOriginal);
    return quantity ? [{ ...item, quantity }] : [];
  });
}
