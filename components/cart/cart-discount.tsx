'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { discountCodeMaxLength } from '@/data/discount-code';
import { cartStore } from '@/lib/cart-store';
import { useCart } from './use-cart';
import { useCartQuote } from './cart-provider';
import { toast } from '@/components/ui/toast';
import { cartDiscountError } from '@/lib/cart-discount-feedback';
import { formatPrice } from '@/utils/money';

export function CartDiscount() {
  const t = useTranslations('Cart');
  const locale = useLocale();
  const code = useCart((state) => state.discountCode);
  const [draft, setDraft] = useState(code ?? '');
  const [invalid, setInvalid] = useState(false);
  const { failure, quotation } = useCartQuote();
  const notified = useRef<string | null>(null);
  const serverError = cartDiscountError(failure);
  const selected = Boolean(code);
  const pendingCode = quotation?.pendingDiscountCode?.code === code
    ? quotation?.pendingDiscountCode : null;
  const inputValue = selected ? code : draft;
  const errorCode = inputValue?.trim()
    ? (invalid ? 'codeInvalid' : selected ? serverError : null) : null;
  const error = errorCode ? t(t.has(`errors.${errorCode}`) ? `errors.${errorCode}` : 'errors.requestFailed') : null;

  useEffect(() => {
    if (!code || quotation?.appliedDiscountCode || quotation?.pendingDiscountCode) { notified.current = null; return; }
    const live = cartStore.getState();
    if (!live.items.length || live.discountCode !== code) return;
    if (!serverError) return;
    const key = JSON.stringify([code, serverError]);
    if (notified.current === key) return;
    notified.current = key;
    toast.add({ type: 'error', title: t('discountCode'),
      description: t(t.has(`errors.${serverError}`) ? `errors.${serverError}` : 'errors.requestFailed') });
  }, [code, serverError, quotation, t]);

  function remove() {
    cartStore.getState().removeCode();
    setDraft('');
    setInvalid(false);
    notified.current = null;
  }
  return (
    <form
      className="space-y-3 rounded-2xl border p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (selected) return;
        if (!draft.trim()) {
          remove();
          return;
        }
        notified.current = null;
        const valid = cartStore.getState().applyCode(draft);
        setInvalid(!valid);
        if (!valid) toast.add({ type: 'error', title: t('discountCode'), description: t('errors.codeInvalid') });
      }}
    >
      <label htmlFor="cart-discount" className="block text-sm font-semibold">
        {t('discountCode')}
      </label>
      <div className="flex flex-wrap gap-2">
        <div className="min-w-32 flex-1 space-y-1.5">
        <Input
          id="cart-discount"
          placeholder={t('discountCodePlaceholder')}
          autoComplete="off"
          maxLength={discountCodeMaxLength}
          value={inputValue}
          readOnly={selected}
          onChange={(event) => {
            setDraft(event.target.value);
            setInvalid(false);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'cart-code-error' : undefined}
          className="h-11"
        />
        {error && <p id="cart-code-error" role="alert" className="text-sm leading-5 text-destructive">{error}</p>}
        </div>
        <Button type={selected ? 'button' : 'submit'} onClick={selected ? remove : undefined} className="min-h-11 self-start">
          {t(selected ? 'removeCode' : 'applyCode')}
        </Button>
      </div>
      {pendingCode && (
        <p role="status" className="rounded-xl border border-brand/20 bg-muted/40 px-3 py-2 text-sm leading-6">
          {t('discountMinimumSpend', {
            remaining: formatPrice(pendingCode.remainingSubtotalFils, locale),
            discount: pendingCode.type === 'fixed'
              ? formatPrice(pendingCode.value, locale)
              : new Intl.NumberFormat(locale, { numberingSystem: 'latn', style: 'percent' }).format(pendingCode.value / 100),
            code: pendingCode.code,
          })}
        </p>
      )}
    </form>
  );
}
