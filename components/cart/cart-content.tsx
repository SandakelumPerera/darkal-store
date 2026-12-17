'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { cartLineKey } from '@/lib/cart-store';
import { useCart } from './use-cart';
import { useCartQuote } from './cart-provider';
import { CartItem } from './cart-item';
import { CartSummary } from './cart-summary';
import { CartDiscount } from './cart-discount';
import { CartNotices } from './cart-notices';
import { cartDiscountError } from '@/lib/cart-discount-feedback';

export function CartContent({ full = false }: { full?: boolean }) {
  const t = useTranslations('Cart');
  const items = useCart((state) => state.items);
  const hydrated = useCart((state) => state.hydrated);
  const details = useCart((state) => state.details);
  const notice = useCart((state) => state.notice);
  const { quotation, loading, failure, retry } = useCartQuote();
  const couponError = cartDiscountError(failure);
  const message = (code: string) =>
    t(t.has(`errors.${code}`) ? `errors.${code}` : 'errors.requestFailed');
  if (!hydrated)
    return (
      <p role="status" className="p-5">
        {t('restoring')}
      </p>
    );
  return (
    <div
      className={
        full ? 'space-y-5' : 'flex min-h-0 flex-1 flex-col overflow-hidden'
      }
    >
      {notice && (
        <p role="alert" className="rounded-xl border p-4 text-sm">
          {t(notice === 'storage' ? 'storageNotice' : 'limitNotice')}
        </p>
      )}
      {!items.length ? (
        <div className="space-y-5 py-10 text-center flex flex-col h-full  justify-center align-middle">
          <Package
            aria-hidden="true"
            className="mx-auto size-12 text-muted-foreground"
          />
          <h2 className="text-xl font-semibold">{t('empty')}</h2>
          <p className="text-muted-foreground">{t('emptyDescription')}</p>
        </div>
      ) : (
        <>
          {couponError && !full && (
            <p role="alert" className="px-4 py-2 text-sm text-destructive">
              {message(couponError)}
            </p>
          )}
          {failure && !couponError && (
            <div
              role="alert"
              className="space-y-3 rounded-2xl border border-destructive/40 p-4"
            >
              <p className="font-medium">{message(failure.code)}</p>
              {failure.issues.map((issue, index) => (
                <p key={index} className="text-sm">
                  {typeof issue.path?.[1] === 'number'
                    ? `${t('itemNumber', { count: issue.path[1] + 1 })}: `
                    : ''}
                  {message(issue.code)}
                </p>
              ))}
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={retry}
              >
                {t('retry')}
              </Button>
            </div>
          )}
          <div
            className={
              full
                ? 'grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]'
                : 'flex min-h-0 flex-1 flex-col overflow-hidden'
            }
            aria-busy={loading}
          >
            <ul
              aria-label={t('items')}
              data-slot="cart-items"
              className={
                full
                  ? 'min-w-0 space-y-4'
                  : 'min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4'
              }
            >
              {items.map((item, index) => {
                const key = cartLineKey(item);
                return (
                  <CartItem
                    key={key}
                    item={item}
                    full={full}
                    details={details[key]}
                    quote={quotation?.items.find(
                      (line) => cartLineKey(line) === key,
                    )}
                    invalid={failure?.issues.some(
                      (issue) =>
                        issue.path?.[0] === 'items' && issue.path[1] === index,
                    )}
                  />
                );
              })}
            </ul>
            {full && (
              <div className="space-y-5">
                {full && <CartDiscount />}
                {quotation && <CartSummary quotation={quotation} full={full} />}
                <CartNotices />
                {full && (
                  <div className="space-y-2">
                    {!quotation || loading || Boolean(failure) ? (
                      <Button
                        type="button"
                        disabled
                        className="min-h-12 w-full rounded-full bg-brand text-white"
                        aria-describedby="checkout-delivery"
                      >
                        {t('checkout')}
                      </Button>
                    ) : (
                      <Button
                        nativeButton={false}
                        render={<Link href="/checkout" />}
                        className="min-h-12 w-full rounded-full bg-brand text-white"
                        aria-describedby="checkout-delivery"
                      >
                        {t('checkout')}
                      </Button>
                    )}
                    <p
                      id="checkout-delivery"
                      className="text-sm text-muted-foreground"
                    >
                      {t('checkoutDelivery')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
