import { useLocale, useTranslations } from 'next-intl';
import { ShoppingBag } from 'lucide-react';
import type { ReactNode } from 'react';
import type { CartQuotation } from '@/data/cart-quotation';
import type { FulfilledCartPricing } from '@/data/cart-fulfillment';
import { Skeleton } from '@/components/ui/skeleton';
import { formatPrice } from '@/utils/money';
import { SummaryLine } from './summary-line';

export function OrderSummary({ quotation, loading = false, children }: {
  quotation: CartQuotation | FulfilledCartPricing | null; loading?: boolean; children?: ReactNode;
}) {
  const t = useTranslations('Checkout');
  const locale = useLocale();
  const fulfilled = quotation && 'fulfillment' in quotation ? quotation as FulfilledCartPricing : null;
  return (
    <section className="min-w-0 rounded-2xl border bg-card shadow-sm" aria-label={t('summary')} aria-busy={loading}>
      <div className="p-5 pb-0 sm:p-6 sm:pb-0">
        <h2 className="flex items-center gap-3 text-xl font-semibold"><ShoppingBag aria-hidden className="size-5 text-brand-readable" />{t('summary')}</h2>
        {loading && <p role="status" className="mt-2 text-sm text-muted-foreground">{t('updating')}</p>}
        <ul className="mt-3 divide-y" aria-label={t('orderItems')}>
          {quotation?.items.map((line, index) => <SummaryLine key={index} line={line} />)
            ?? Array.from({ length: 2 }, (_, index) => (
              <li key={index} className="flex gap-3 py-4" aria-hidden>
                <Skeleton className="size-14 rounded-xl" /><div className="flex-1 space-y-3"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
              </li>
            ))}
        </ul>
        <dl className="space-y-3 border-t py-5 text-sm tabular-nums">
          {fulfilled?.originalMerchandiseTotalFils !== null && fulfilled?.originalMerchandiseTotalFils !== undefined && (
            <div className="flex justify-between gap-3 text-muted-foreground">
              <dt>{t('originalSubtotal')}</dt><dd>{formatPrice(fulfilled.originalMerchandiseTotalFils, locale)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3"><dt>{t('subtotal')}</dt><dd>{quotation ? formatPrice(quotation.merchandiseSubtotalFils, locale) : '—'}</dd></div>
          {quotation?.appliedDiscountCode && (
            <div className="flex justify-between gap-3 text-emerald-700 dark:text-emerald-300">
              <dt>{t('discount')} <bdi>({quotation.appliedDiscountCode.code})</bdi></dt>
              <dd>−{formatPrice(quotation.discountAmountFils, locale)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt>{t(fulfilled?.fulfillment.method === 'PICKUP' ? 'PICKUP' : 'deliveryCharge')}</dt>
            <dd>{fulfilled ? fulfilled.fulfillment.deliveryFeeFils === 0 ? t('free') : formatPrice(fulfilled.fulfillment.deliveryFeeFils, locale) : t('selectCityHint')}</dd>
          </div>
        </dl>
      </div>
      <div className="flex items-center justify-between gap-4 border-t bg-muted/40 px-5 py-5 sm:px-6">
        <div><p className="font-semibold">{t('payable')}</p><p className="text-sm text-muted-foreground">{t('currency')}</p></div>
        <strong className="text-2xl font-bold text-brand-readable tabular-nums" data-slot="checkout-payable">
          {fulfilled ? formatPrice(fulfilled.finalPayableTotalFils, locale) : '—'}
        </strong>
      </div>
      {children && <div className="space-y-4 border-t p-5 sm:p-6">{children}</div>}
    </section>
  );
}
