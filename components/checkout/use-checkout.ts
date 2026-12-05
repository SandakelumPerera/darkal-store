'use client';

import { useEffect, useMemo, useRef, useState, type FormEventHandler } from 'react';
import { useForm, useWatch, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useStore } from 'zustand';
import { useLocale, useTranslations } from 'next-intl';
import type { PublicDeliveryConfig } from '@/data/delivery';
import { cartStore } from '@/lib/cart-store';
import { cartRequestKey } from '@/lib/cart-quote-controller';
import { checkoutDefaults, checkoutFormSchema, type CheckoutFormValues } from '@/lib/checkout-validation';
import { CheckoutRequestError, placeGuestOrder } from '@/lib/checkout-api';
import { createCheckoutSubmission } from '@/lib/checkout-submission';
import { toast } from '@/components/ui/toast';
import { useCart } from '@/components/cart/use-cart';
import { useRouter } from '@/utils/i18n/routing';
import { useCheckoutQuote } from './use-checkout-quote';
import type { FulfilledCartQuotation } from '@/data/cart-fulfillment';
import type { CartQuotationRequest } from '@/data/cart-quotation';

export function useCheckout(config: PublicDeliveryConfig) {
  const locale = useLocale();
  const t = useTranslations('Checkout');
  const cartMessages = useTranslations('Cart');
  const router = useRouter();
  const form = useForm({ defaultValues: checkoutDefaults(config), resolver: zodResolver(checkoutFormSchema) });
  const method = useWatch({ control: form.control, name: 'method' });
  const cityIdentifier = useWatch({ control: form.control, name: 'cityIdentifier' });
  const items = useCart((state) => state.items);
  const discountCode = useCart((state) => state.discountCode);
  const hydrated = useCart((state) => state.hydrated);
  const request = useMemo(() => items.length && (method === 'PICKUP' ? config.pickupEnabled
    : config.cities.some((city) => city.identifier === cityIdentifier))
    ? { items, ...(discountCode ? { discountCode } : {}),
      fulfillment: method === 'PICKUP' ? { method } : { method, cityIdentifier } } : null,
  [items, discountCode, method, cityIdentifier, config]);
  const quote = useCheckoutQuote(request, hydrated);
  const [submission] = useState(() => createCheckoutSubmission({
    storage: () => sessionStorage,
    place: (input, key) => placeGuestOrder(input, key, locale === 'ar' ? 'ar' : 'en'),
  }));
  const progress = useStore(submission.state);
  const submitLock = useRef(false);
  const submittedRequest = useRef<CartQuotationRequest | null>(null);
  const [frozenQuote, setFrozenQuote] = useState<FulfilledCartQuotation | null>(null);
  const completed = useRef<string | null>(null);
  const busy = progress.status === 'pending' || form.formState.isSubmitting;
  const uncertain = progress.status === 'uncertain';
  const message = (code: string) => t.has(`errors.${code}`) ? t(`errors.${code}`)
    : cartMessages.has(`errors.${code}`) ? cartMessages(`errors.${code}`) : t('errors.requestFailed');

  useEffect(() => { if (hydrated) void submission.initialize(); }, [submission, hydrated]);
  useEffect(() => {
    if (!progress.order || completed.current === progress.order.reference) return;
    completed.current = progress.order.reference;
    toast.add({ type: 'success', title: t('placed') });
    cartStore.getState().setOpen(false);
    router.replace(`/orders/${progress.order.reference}`);
  }, [progress.order, router, t]);
  useEffect(() => {
    if (!progress.error) return;
    const error = progress.error;
    toast.add({ type: 'error', title: message(error instanceof CheckoutRequestError ? error.code : 'networkError') });
    // Field names are allowlisted; never apply arbitrary paths from a response to the form.
    if (!(error instanceof CheckoutRequestError)) return;
    const fields = new Set(['customer.firstName', 'customer.lastName', 'customer.email', 'customer.mobile', 'emailOrderSummary',
      'deliveryAddress.streetAddress', 'deliveryAddress.building', 'deliveryAddress.apartment', 'deliveryAddress.landmark', 'notes']);
    for (const issue of error.issues) {
      const path = issue.path.join('.');
      if (fields.has(path)) form.setError(path as FieldPath<CheckoutFormValues>, { message: issue.message });
    }
    // The submitting callback adopts updated quotes against its captured request below.
  // Translations/form identity changes must not replay the same submission error.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress.error]);

  const submit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (submitLock.current || busy || uncertain || !quote.canCheckout || !quote.reviewed
      || !quote.quotation || !request || progress.status !== 'ready') return;
    submitLock.current = true;
    const displayed = quote.quotation;
    const captured = request;
    try {
      await form.handleSubmit(async (details) => {
        const current = cartStore.getState();
        if (cartRequestKey({ ...captured, items: current.items, discountCode: current.discountCode }) !== cartRequestKey(captured)) {
          quote.retry(); return;
        }
        submittedRequest.current = captured;
        setFrozenQuote(displayed);
        await submission.submit({ ...details, items: captured.items, discountCode: captured.discountCode,
          acknowledgment: displayed.acknowledgment.token });
        const error = submission.state.getState().error;
        if (error instanceof CheckoutRequestError) {
          if (error.quotation) quote.adopt(error.quotation, captured);
          else if (['cityUnavailable', 'pickupDisabled'].includes(error.code)) {
            quote.retry();
            router.refresh();
          } else if (error.issues.some((issue) => ['items', 'discountCode'].includes(String(issue.path[0])))) quote.retry();
        }
      }, () => toast.add({ type: 'error', title: t('checkDetails') }))(event);
    } finally { submitLock.current = false; }
  };
  return {
    form, method, request, quote, progress, hydrated, hasItems: Boolean(items.length),
    busy, uncertain, submit, message,
    displayQuote: (busy || uncertain) && frozenQuote ? frozenQuote : quote.quotation,
    retry: async () => {
      await (uncertain ? submission.retry() : submission.initialize());
      const error = submission.state.getState().error;
      if (error instanceof CheckoutRequestError && error.quotation && submittedRequest.current) {
        quote.adopt(error.quotation, submittedRequest.current);
      }
    },
  };
}
