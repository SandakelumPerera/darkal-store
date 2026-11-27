import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { z } from 'zod';
import type { CartPresentation, CartQuotationRequest, ProductSelection } from '@/data/cart-quotation';
import type { LocalizedText } from '@/data/types';
import { cartQuotationSchema, maxCartLines, maxCartQuantity } from '@/lib/cart-validation';
import { maxCartNoteLength, restoreCartNotes } from '@/lib/cart-notes';
import { cartLineKey } from '@/lib/cart-line-key';
import { reconcileLineHistory, restoreLineHistory, remainingAfterPurchase, type CartLineHistory, type CartPurchase } from '@/lib/cart-purchase';
export { cartLineKey } from '@/lib/cart-line-key';

export type CartSelection = CartQuotationRequest['items'][number];
export type CartDetails = CartPresentation & {
  contents?: { name?: LocalizedText; optionKey: string; quantity: number }[];
};
export const cartUnitCount = (items: readonly CartSelection[]) => items.reduce((total, item) => total + item.quantity, 0);
export const cartStorageKey = 'atelier-cart-v1';

export type CartState = CartQuotationRequest & {
  hydrated: boolean;
  notice: 'limit' | 'storage' | null;
  details: Record<string, CartDetails>;
  notes: Record<string, string>;
  lineHistory: CartLineHistory;
  completePurchase: (purchase: CartPurchase) => void;
  open: boolean;
  addProduct: (id: string, optionKey: string, quantity?: number, details?: CartDetails) => boolean;
  addBundle: (id: string, quantity?: number, details?: CartDetails) => boolean;
  setQuantity: (key: string, quantity: number) => boolean;
  increase: (key: string) => boolean;
  decrease: (key: string) => boolean;
  remove: (key: string) => void;
  clear: () => void;
  applyCode: (code: string) => boolean;
  removeCode: () => void;
  setOpen: (open: boolean) => void;
  rememberDetails: (details: Record<string, CartDetails>) => void;
  setNote: (key: string, note: string) => boolean;
};

function validSelections(items: CartSelection[], discountCode?: string) {
  // The server rejects empty carts; local storage must also represent an empty cart.
  return cartQuotationSchema.safeExtend({ items: z.array(cartQuotationSchema.shape.items.element).max(maxCartLines) })
    .safeParse({ items, ...(items.length && discountCode !== undefined ? { discountCode } : {}) });
}

export function createCartStore(storage?: StateStorage) {
  function storageFailure() {
    queueMicrotask(() => {
      if (store.getState().notice !== 'storage') store.setState({ notice: 'storage' });
    });
  }
  const safeStorage: StateStorage = {
    getItem: (key) => { try { return (storage ?? localStorage).getItem(key); } catch { storageFailure(); return null; } },
    setItem: (key, value) => { try { return (storage ?? localStorage).setItem(key, value); } catch { storageFailure(); } },
    removeItem: (key) => { try { return (storage ?? localStorage).removeItem(key); } catch { storageFailure(); } },
  };
  const store = createStore<CartState>()(persist((set, get) => {
    function commit(items: CartSelection[], discountCode = get().discountCode) {
      const parsed = validSelections(items, discountCode);
      if (!parsed.success) { set({ notice: 'limit' }); return false; }
      set({ ...parsed.data, discountCode: parsed.data.discountCode, notice: null,
        lineHistory: reconcileLineHistory(get().items, parsed.data.items, get().lineHistory),
        notes: restoreCartNotes(get().notes, parsed.data.items.map(cartLineKey)) });
      return true;
    }
    function add(item: CartSelection, details?: CartDetails) {
      if (!get().hydrated) return false;
      if (!validSelections([item]).success) { set({ notice: 'limit', open: true }); return false; }
      const key = cartLineKey(item);
      const previous = get().items.find((entry) => cartLineKey(entry) === key);
      const selection = { ...item, quantity: item.quantity + (previous?.quantity ?? 0) };
      const items = previous ? get().items.map((entry) => cartLineKey(entry) === key ? selection : entry)
        : [...get().items, selection];
      if (!commit(items)) { set({ open: true }); return false; }
      if (details) set({ details: { ...get().details, [key]: details } });
      set({ open: true });
      return true;
    }
    function change(key: string, delta: number) {
      const item = get().items.find((entry) => cartLineKey(entry) === key);
      return item ? get().setQuantity(key, item.quantity + delta) : false;
    }
    return {
      items: [], discountCode: undefined, hydrated: false, notice: null, details: {}, notes: {}, lineHistory: {}, open: false,
      completePurchase: (purchase) => {
        if (get().hydrated) commit(remainingAfterPurchase(get().items, get().lineHistory, purchase));
      },
      addProduct: (productId, optionKey, quantity = 1, details) =>
        add({ type: 'product', productId: productId.toLowerCase(), optionKey, quantity } satisfies ProductSelection, details),
      addBundle: (offerId, quantity = 1, details) => add({ type: 'bundle', offerId: offerId.toLowerCase(), quantity }, details),
      setQuantity: (key, quantity) => {
        if (!get().hydrated || !get().items.some((item) => cartLineKey(item) === key)) return false;
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxCartQuantity) {
          set({ notice: 'limit' }); return false;
        }
        return commit(get().items.map((item) => cartLineKey(item) === key ? { ...item, quantity } : item));
      },
      increase: (key) => change(key, 1), decrease: (key) => change(key, -1),
      remove: (key) => { if (get().hydrated) commit(get().items.filter((item) => cartLineKey(item) !== key)); },
      clear: () => { if (get().hydrated) set({ items: [], discountCode: undefined, details: {}, notes: {}, lineHistory: {}, notice: null }); },
      applyCode: (code) => {
        const parsed = cartQuotationSchema.shape.discountCode.safeParse(code);
        if (!get().hydrated || !get().items.length || !parsed.success) return false;
        return commit(get().items, parsed.data);
      },
      removeCode: () => set({ discountCode: undefined, notice: null }),
      setOpen: (open) => set({ open }),
      rememberDetails: (details) => set({ details: { ...get().details, ...details } }),
      setNote: (key, note) => {
        if (!get().hydrated || typeof note !== 'string' || note.length > maxCartNoteLength
          || !get().items.some((item) => cartLineKey(item) === key)) return false;
        const notes = { ...get().notes };
        if (note.length) notes[key] = note;
        else delete notes[key];
        set({ notes });
        return true;
      },
    };
  }, {
    name: cartStorageKey, version: 1, skipHydration: true,
    storage: createJSONStorage(() => safeStorage),
    partialize: ({ items, discountCode, notes, lineHistory }) => ({ items, discountCode: items.length ? discountCode : undefined, notes, lineHistory }),
    merge: (persisted, current) => {
      const record = persisted as (Partial<CartQuotationRequest> & { notes?: unknown; lineHistory?: unknown }) | null;
      const parsed = validSelections(record?.items ?? [], record?.discountCode);
      if (!parsed.success) return { ...current, notice: 'storage' };
      // Reuse action semantics to merge legacy duplicated lines without persisting any metadata.
      const merged = new Map<string, CartSelection>();
      for (const item of parsed.data.items) {
        const key = cartLineKey(item);
        merged.set(key, { ...item, quantity: item.quantity + (merged.get(key)?.quantity ?? 0) });
      }
      const normalized = validSelections([...merged.values()], parsed.data.discountCode);
      return normalized.success ? { ...current, ...normalized.data,
        discountCode: normalized.data.discountCode,
        lineHistory: restoreLineHistory(normalized.data.items, record?.lineHistory),
        notes: restoreCartNotes(record?.notes, normalized.data.items.map(cartLineKey)) } : { ...current, notice: 'storage' };
    },
    onRehydrateStorage: () => (_state, error) => {
      if (error) store.setState({ notice: 'storage' });
    },
  }));
  return store;
}

export const cartStore = createCartStore();
let hydration: Promise<void> | undefined;
export function hydrateCart() {
  hydration ??= Promise.resolve(cartStore.persist.rehydrate()).finally(() => cartStore.setState({ hydrated: true }));
  return hydration;
}
