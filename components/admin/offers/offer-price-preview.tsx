import { useLocale, useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';
import type { BundlePricingProduct } from '@/data/bundle-offer';
import { calculateBundlePrice } from '@/utils/bundle-pricing';
import { formatPrice, parseJodFils } from '@/utils/money';
import type { OfferFormValues } from './offer-form-schema';

export function OfferPricePreview({ products }: { products: ReadonlyMap<string, BundlePricingProduct> }) {
  const locale = useLocale();
  const t = useTranslations('admin.offers');
  const { control } = useFormContext<OfferFormValues>();
  const [items, discount] = useWatch({ control, name: ['items', 'discount'] });
  const discountFils = parseJodFils(discount);
  const price = calculateBundlePrice(items, discountFils ?? NaN, products);
  const summary = [
    { label: t('regularTotal'), value: price.regularFils },
    { label: t('discount'), value: discountFils },
    { label: t('finalPrice'), value: price.finalFils },
  ];

  return (
    <div className="space-y-2 rounded-xl border bg-muted/30 p-4" aria-live="polite">
      <dl className="grid gap-3 sm:grid-cols-3">
        {summary.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums">{value === undefined ? '—' : formatPrice(value, locale)}</dd>
          </div>
        ))}
      </dl>
      {price.issue && <p className="text-sm text-muted-foreground">{t(price.issue)}</p>}
    </div>
  );
}
