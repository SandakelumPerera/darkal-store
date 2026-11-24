import { createStore } from 'zustand/vanilla';
import type { CartQuotation, CartQuotationRequest } from '@/data/cart-quotation';
import { CartQuoteRequestError, fetchCartQuote, type QuoteFailure } from '@/lib/cart-quote-client';

export type QuoteState = {
  key: string;
  status: 'idle' | 'loading' | 'refreshing' | 'success' | 'error';
  quotation: CartQuotation | null;
  failure: QuoteFailure | null;
};
export const cartRequestKey = (request: CartQuotationRequest) => JSON.stringify(request.items.length ? request : { items: [] });

export function cartQuoteView(state: QuoteState, request: CartQuotationRequest, hydrated: boolean) {
  const current = hydrated && request.items.length > 0 && state.key === cartRequestKey(request);
  return {
    quotation: current ? state.quotation : null,
    failure: current ? state.failure : null,
    loading: !hydrated || (request.items.length > 0 && (!current || state.status === 'loading' || state.status === 'refreshing')),
    refreshing: current && state.status === 'refreshing',
    canCheckout: current && state.status === 'success' && state.quotation !== null && state.failure === null,
  };
}

export function createQuoteController(
  fetchQuote = fetchCartQuote,
  delay = 250,
  onQuote?: (quote: CartQuotation) => void,
) {
  const state = createStore<QuoteState>(() => ({ key: '', status: 'idle', quotation: null, failure: null }));
  let sequence = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: AbortController | undefined;
  function cancel() {
    sequence++;
    clearTimeout(timer);
    abort?.abort();
  }
  function schedule(request: CartQuotationRequest) {
    cancel();
    const current = sequence;
    const key = cartRequestKey(request);
    if (!request.items.length) {
      state.setState({ key, status: 'idle', quotation: null, failure: null });
      return;
    }
    const previous = state.getState();
    const quotation = previous.key === key ? previous.quotation : null;
    state.setState({
      key, status: quotation ? 'refreshing' : 'loading', quotation,
      failure: previous.key === key ? previous.failure : null,
    });
    timer = setTimeout(async () => {
      const controller = new AbortController();
      abort = controller;
      try {
        const quotation = await fetchQuote(request, controller.signal);
        if (current !== sequence || controller.signal.aborted) return;
        onQuote?.(quotation);
        state.setState({ key, status: 'success', quotation, failure: null });
      } catch (error) {
        if (current !== sequence || controller.signal.aborted) return;
        const failure = error instanceof CartQuoteRequestError ? error.failure : { code: 'networkError', issues: [] };
        state.setState({ key, status: 'error', quotation: null, failure });
      }
    }, delay);
  }
  return { state, schedule, cancel };
}
