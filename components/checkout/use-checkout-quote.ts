'use client';

import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import type { CartQuotation, CartQuotationRequest } from '@/data/cart-quotation';
import type { FulfilledCartQuotation } from '@/data/cart-fulfillment';
import { createQuoteController, cartQuoteView, cartRequestKey } from '@/lib/cart-quote-controller';
import { fetchCheckoutQuote } from '@/lib/checkout-api';

export const checkoutDisplayKey = (quote: CartQuotation) => {
  const { acknowledgment: _ack, ...values } = quote as FulfilledCartQuotation;
  void _ack;
  return JSON.stringify(values);
};

export function useCheckoutQuote(request: CartQuotationRequest | null, hydrated: boolean) {
  const [review, setReview] = useState<{ key: string; display: string } | null>(null);
  const [approved, setApproved] = useState<string | null>(null);
  const [controller] = useState(() => {
    const instance = createQuoteController(fetchCheckoutQuote, 250, (next) => {
      const previous = instance.state.getState();
      if (previous.quotation && checkoutDisplayKey(previous.quotation) !== checkoutDisplayKey(next)) {
        setReview({ key: previous.key, display: checkoutDisplayKey(next) });
        setApproved(null);
      }
    });
    return instance;
  });
  const state = useStore(controller.state);
  const currentRequest = request ?? { items: [] };
  const view = cartQuoteView(state, currentRequest, hydrated);
  const quotation = view.quotation as FulfilledCartQuotation | null;
  const key = cartRequestKey(currentRequest);
  const display = quotation && checkoutDisplayKey(quotation);
  const needsReview = Boolean(review?.key === key && quotation);
  const reviewed = !needsReview || approved === `${key}:${display}`;

  useEffect(() => {
    if (hydrated && request) controller.schedule(request);
    return () => controller.cancel();
  }, [controller, request, hydrated]);
  useEffect(() => {
    if (!request || !hydrated) return;
    const refresh = () => { if (document.visibilityState === 'visible') controller.schedule(request); };
    const interval = setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(interval); window.removeEventListener('focus', refresh); };
  }, [controller, request, hydrated]);
  useEffect(() => {
    if (!quotation || !request) return;
    const ttl = quotation.acknowledgment.expiresAt - quotation.acknowledgment.issuedAt;
    const delay = Math.min(2_147_483_647, Math.max(5_000, ttl));
    const timer = setTimeout(() => controller.schedule(request), delay);
    return () => clearTimeout(timer);
  }, [controller, quotation, request]);

  function adopt(next: FulfilledCartQuotation, original: CartQuotationRequest) {
    if (cartRequestKey(original) !== key) {
      if (quotation) setReview({ key, display: checkoutDisplayKey(quotation) });
      setApproved(null);
      return;
    }
    controller.cancel();
    controller.state.setState({ key, status: 'success', quotation: next, failure: null });
    setReview({ key, display: checkoutDisplayKey(next) });
    setApproved(null);
  }
  return {
    ...view, quotation, needsReview, reviewed, adopt,
    approve: (value: boolean) => setApproved(value ? `${key}:${display}` : null),
    retry: () => request && controller.schedule(request),
  };
}
