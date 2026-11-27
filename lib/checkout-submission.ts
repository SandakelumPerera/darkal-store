import { createStore } from 'zustand/vanilla';
import { CheckoutRequestError, initializeCheckoutSession, placeGuestOrder, recoverGuestOrder } from '@/lib/checkout-api';
import { newCheckoutReceipt, readCheckoutReceipt, writeCheckoutReceipt, type ReceiptStorage, type CheckoutReceipt } from '@/lib/checkout-receipt';
import { captureCartPurchase } from '@/lib/cart-purchase';
import { cartLineKey, cartStore, type CartState } from '@/lib/cart-store';
import type { StoreApi } from 'zustand/vanilla';
import type { GuestOrderRequest } from '@/lib/order-validation';
import type { GuestOrder } from '@/lib/checkout-validation';

type SubmissionState = {
  status: 'initializing' | 'ready' | 'pending' | 'uncertain' | 'blocked' | 'success';
  error: unknown;
  order: GuestOrder | null;
};
type Options = {
  storage: () => ReceiptStorage; cart?: StoreApi<CartState>;
  initialize?: typeof initializeCheckoutSession; place?: typeof placeGuestOrder; recover?: typeof recoverGuestOrder;
};

export function createCheckoutSubmission(options: Options) {
  const cart = options.cart ?? cartStore;
  const state = createStore<SubmissionState>(() => ({ status: 'initializing', error: null, order: null }));
  let receipt: CheckoutReceipt | null = null;
  let frozen: GuestOrderRequest | null = null;
  let locked = false;
  let uncertainOwnership = false;
  function finish(order: GuestOrder) {
    if (!receipt) throw new Error('Submission receipt required.');
    receipt = { ...receipt, reference: order.reference };
    try { writeCheckoutReceipt(options.storage(), receipt); } catch { /* Persistence is confirmed; never re-place this order. */ }
    const purchased = new Map(receipt.purchase.items.map((line) => [cartLineKey(line), line.quantity]));
    const matches = order.snapshot.quotation.items.length === purchased.size
      && order.snapshot.quotation.items.every((line) => purchased.get(cartLineKey(line)) === line.quantity);
    if (matches) cart.getState().completePurchase(receipt.purchase);
    state.setState({ status: 'success', error: null, order });
    return order;
  }
  async function initialize() {
    if (locked) return;
    locked = true;
    state.setState({ status: 'initializing', error: null });
    try {
      receipt = readCheckoutReceipt(options.storage());
      if (receipt) {
        uncertainOwnership = true;
        const order = await (options.recover ?? recoverGuestOrder)(receipt.key);
        if (order) return finish(order);
        if (receipt.reference) throw new CheckoutRequestError(409, { code: 'confirmationUnavailable' });
      } else await (options.initialize ?? initializeCheckoutSession)();
      state.setState({ status: 'ready' });
    } catch (error) { state.setState({ status: 'blocked', error }); }
    finally { locked = false; }
  }
  async function submit(input: GuestOrderRequest, retry = false) {
    if (locked || !['ready', 'uncertain'].includes(state.getState().status)
      || (state.getState().status === 'uncertain' && !retry)) return;
    const purchase = captureCartPurchase(cart.getState());
    locked = true;
    const wasUncertain = state.getState().status === 'uncertain';
    state.setState({ status: 'pending', error: null });
    try {
      if (receipt) {
        const existing = await (options.recover ?? recoverGuestOrder)(receipt.key);
        if (existing) return finish(existing);
      }
      if (!retry || !frozen) {
        frozen = structuredClone(input);
        receipt = newCheckoutReceipt(uncertainOwnership && receipt ? receipt.purchase : purchase, receipt?.key);
        writeCheckoutReceipt(options.storage(), receipt);
      }
      if (!receipt || !frozen) throw new Error('Submission receipt required.');
      const order = await (options.place ?? placeGuestOrder)(frozen, receipt.key);
      return finish(order);
    } catch (error) {
      const ambiguous = !(error instanceof CheckoutRequestError)
        || error.status >= 500 || ['orderProcessing', 'idempotencyConflict'].includes(error.code);
      if (ambiguous) uncertainOwnership = true;
      const updatedQuote = error instanceof CheckoutRequestError && Boolean(error.quotation);
      state.setState({ status: (ambiguous || wasUncertain) && !updatedQuote ? 'uncertain' : 'ready', error });
    } finally { locked = false; }
  }
  return {
    state, initialize, submit,
    retry: () => frozen ? submit(frozen, true) : initialize(),
  };
}
