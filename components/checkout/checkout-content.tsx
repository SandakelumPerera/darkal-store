'use client';

import { useTranslations } from 'next-intl';
import { LockKeyhole, Package } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import type { PublicDeliveryConfig } from '@/data/delivery';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Link } from '@/utils/i18n/routing';
import { useCartQuote } from '@/components/cart/cart-provider';
import { CartDiscount } from '@/components/cart/cart-discount';
import { useCheckout } from './use-checkout';
import { CheckoutForm } from './checkout-form';
import { OrderSummary } from './order-summary';
import { CheckoutLoading } from './checkout-status';

export function CheckoutContent({ config }: { config: PublicDeliveryConfig }) {
  const t = useTranslations('Checkout');
  const checkout = useCheckout(config);
  const cartQuote = useCartQuote();
  const { form, progress, quote, busy, uncertain, message } = checkout;
  if (!checkout.hydrated) return <CheckoutLoading />;
  const engaged = busy || uncertain || progress.status === 'success';
  if (!checkout.hasItems && !engaged)
    return (
      <div className="space-y-5 rounded-2xl border bg-card p-10 text-center">
        <Package
          aria-hidden
          className="mx-auto size-12 text-muted-foreground"
        />
        <h2 className="text-xl font-semibold">{t('empty')}</h2>
        <Button nativeButton={false} render={<Link href="/products" />}>
          {t('continue')}
        </Button>
      </div>
    );
  const available = Boolean(config.cities.length || config.pickupEnabled);
  const blocked = progress.status !== 'ready';
  const error = quote.failure ?? (!checkout.request ? cartQuote.failure : null);
  const canPlace =
    available &&
    quote.canCheckout &&
    quote.reviewed &&
    !busy &&
    !blocked &&
    !uncertain;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-8">
      <div className="min-w-0 space-y-5">
        {!available && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/40 p-4"
          >
            {t('errors.fulfillmentUnavailable')}
          </p>
        )}
        {progress.status === 'initializing' && (
          <p role="status" className="text-sm text-muted-foreground">
            {t('initializing')}
          </p>
        )}
        {progress.status === 'blocked' && (
          <div role="alert" className="space-y-3 rounded-xl border p-4">
            <p>
              {message(
                progress.error instanceof Error
                  ? progress.error.message
                  : 'sessionUnavailable',
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void checkout.retry()}
            >
              {t('retry')}
            </Button>
          </div>
        )}
        {uncertain && (
          <div
            role="alert"
            className="space-y-3 rounded-xl border border-brand/40 p-5"
          >
            <p>{t('uncertain')}</p>
            <Button type="button" onClick={() => void checkout.retry()}>
              {t('retrySubmission')}
            </Button>
          </div>
        )}
        {progress.status === 'pending' && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-xl bg-muted/50 p-4 text-sm"
          >
            <Spinner aria-hidden className="motion-reduce:animate-none" />
            {t('placing')}
          </p>
        )}
        <CheckoutForm
          form={form}
          config={config}
          submit={checkout.submit}
          disabled={busy || uncertain || progress.status === 'success'}
        />
      </div>
      <aside className="min-w-0 space-y-5 lg:sticky lg:top-6">
        <OrderSummary
          quotation={
            checkout.displayQuote ??
            (!checkout.request ? cartQuote.quotation : null)
          }
          loading={quote.loading && !uncertain}
        >
          {error && (
            <div
              role="alert"
              className="space-y-3 rounded-xl border border-destructive/40 p-4 text-sm"
            >
              <p>{message(error.code)}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={quote.retry}
              >
                {t('retryQuote')}
              </Button>
            </div>
          )}
          {quote.needsReview && !uncertain && (
            <label className="flex items-start gap-3 rounded-xl border border-brand/40 bg-brand-soft p-4 text-sm dark:bg-brand/15">
              <input
                type="checkbox"
                checked={quote.reviewed}
                onChange={(event) => quote.approve(event.target.checked)}
                className="mt-1 size-4 shrink-0 accent-brand"
                disabled={busy}
              />
              <span>
                <strong className="block">{t('quoteChanged')}</strong>
                {t('confirmUpdatedQuote')}
              </span>
            </label>
          )}
          <Button
            form="guest-checkout"
            type="submit"
            disabled={!canPlace}
            className="min-h-12 w-full rounded-full bg-brand text-base text-white hover:bg-brand-hover"
          >
            {busy ? (
              <>
                <Spinner
                  aria-hidden
                  data-icon="inline-start"
                  className="motion-reduce:animate-none"
                />
                {t('placing')}
              </>
            ) : (
              t('placeOrder')
            )}
          </Button>
          <p className="flex items-start justify-center gap-2 text-sm text-muted-foreground">
            <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t('privacyHelp')}
          </p>
          <p className="text-center text-xs leading-5 text-muted-foreground">
            {t('legalBefore')}{' '}
            <Link
              href="/terms"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {t('legalTerms')}
            </Link>{' '}
            {t('legalAnd')}{' '}
            <Link
              href="/privacy"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {t('legalPrivacy')}
            </Link>
            .
          </p>
        </OrderSummary>
        <fieldset
          disabled={busy || uncertain || progress.status === 'success'}
          className="min-w-0"
        >
          <legend className="sr-only">{t('discount')}</legend>
          <CartDiscount />
        </fieldset>
        <Link
          href="/cart"
          className="block text-center text-sm font-medium text-brand-readable underline underline-offset-4"
        >
          {t('backToCart')}
        </Link>
      </aside>
    </div>
  );
}
