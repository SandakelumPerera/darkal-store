'use client';

import { ChevronDown, PackageOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CatalogImage } from '@/components/shared/catalog-image';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import type { Offer } from '@/data/types';
import OfferCard from '@/components/Home/offer-card';

export function BundleOfferCard({ offer, locale, featured = false, details = false }: { offer: Offer; locale: string; featured?: boolean; details?: boolean }) {
  const t = useTranslations('Offers');
  const language = locale === 'ar' ? 'ar' : 'en';
  const count = offer.items.reduce((total, item) => total + item.quantity, 0);

  const contents = <div className="border-t bg-muted/20 px-5 py-5 sm:px-7">
    <h3 className="mb-4 font-semibold text-brand-readable">{t('included')}</h3>
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {offer.items.map(({ product, optionKey, quantity }, index) => <li key={`${product._id}-${optionKey}-${index}`}
        className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
          <CatalogImage src={product.image} alt={product.name[language]} sizes="64px" className="object-cover" />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-card-foreground">{quantity} × {product.name[language]}</p>
          <p className="text-sm text-muted-foreground">{optionKey}</p>
        </div>
      </li>)}
    </ul>
  </div>;

  if (details) return <div className="min-w-0 overflow-hidden rounded-3xl border bg-card shadow-sm">
    <OfferCard offer={offer} locale={locale} details />
    {contents}
  </div>;

  return <Collapsible className="min-w-0 overflow-hidden rounded-3xl border bg-card shadow-sm">
    <OfferCard offer={offer} locale={locale} featured={featured} />
    <div className="px-5 pb-5 sm:px-7">
      <CollapsibleTrigger render={<Button variant="outline" className="min-h-11 gap-2 rounded-full" />}>
        <PackageOpen data-icon="inline-start" aria-hidden />
        {t('showIncluded', { count })}
        <ChevronDown data-icon="inline-end" aria-hidden className="transition-transform group-data-[panel-open]/button:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
    </div>
    <CollapsibleContent>{contents}</CollapsibleContent>
  </Collapsible>;
}
