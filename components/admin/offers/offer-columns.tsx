import { Pencil, Trash2 } from 'lucide-react';
import type { useTranslations } from 'next-intl';
import { bundleOfferStatus, type AdminBundleOffer } from '@/data/bundle-offer';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Link, type Locale } from '@/utils/i18n/routing';
import { formatPrice } from '@/utils/money';
import type { DataTableColumn } from '../data-table/use-data-table';
import { DataTableActionsSkeleton } from '../data-table/data-table-skeleton';
import { offersPath } from './offer-api';

export function offerColumns({ t, actions, locale, now, busy, onDelete }: {
  t: ReturnType<typeof useTranslations<'admin.offers'>>;
  actions: string;
  locale: Locale;
  now: number;
  busy: boolean;
  onDelete: (offer: AdminBundleOffer) => void;
}): DataTableColumn<AdminBundleOffer>[] {
  const date = new Intl.DateTimeFormat(locale, { numberingSystem: 'latn', dateStyle: 'medium', timeStyle: 'short' });
  const money = (value?: number) => value === undefined ? '—' : formatPrice(value, locale);
  return [
    { accessorKey: 'code', header: t('code'), meta: { skeleton: <Skeleton className="h-4 w-28" /> },
      cell: ({ row }) => <bdi>{row.original.code}</bdi> },
    { id: 'title', accessorFn: (offer) => offer.title[locale], header: t('title'),
      meta: { skeleton: <Skeleton className="h-4 w-40" /> } },
    { id: 'regularFils', accessorFn: (offer) => offer.pricing.regularFils, header: t('regularTotal'),
      meta: { skeleton: <Skeleton className="h-4 w-16" /> }, cell: ({ row }) => money(row.original.pricing.regularFils) },
    { accessorKey: 'discountFils', header: t('discount'), meta: { skeleton: <Skeleton className="h-4 w-16" /> },
      cell: ({ row }) => money(row.original.discountFils) },
    { id: 'finalFils', accessorFn: (offer) => offer.pricing.finalFils, header: t('finalPrice'),
      meta: { skeleton: <Skeleton className="h-4 w-16" /> }, cell: ({ row }) => money(row.original.pricing.finalFils) },
    { id: 'expiresAt', accessorFn: (offer) => offer.expiresAt ? Date.parse(offer.expiresAt) : undefined,
      header: t('expiry'), meta: { skeleton: <Skeleton className="h-4 w-40" /> },
      cell: ({ row: { original: offer } }) => offer.expiresAt
        ? <time className="whitespace-nowrap" dateTime={offer.expiresAt}>{date.format(new Date(offer.expiresAt))}</time> : t('noExpiry') },
    { id: 'status', accessorFn: (offer) => bundleOfferStatus(offer, now), filterFn: 'equals', header: t('status'),
      meta: { skeleton: <Skeleton className="h-6 w-20 rounded-full" /> },
      cell: ({ row: { original: offer } }) => (
        <>
          <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium">{t(bundleOfferStatus(offer, now))}</span>
          {offer.pricing.issue && <p className="mt-1 text-xs text-destructive">{t(offer.pricing.issue)}</p>}
        </>
      ) },
    { id: 'actions', header: actions, meta: { align: 'end', skeleton: <DataTableActionsSkeleton /> },
      cell: ({ row: { original: offer } }) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" aria-label={t('editCode', { code: offer.code })} nativeButton={false}
            render={<Link href={`${offersPath}/${offer._id}/edit`} />}><Pencil /></Button>
          <Button variant="ghost" size="sm" aria-label={t('deleteCode', { code: offer.code })} disabled={busy}
            onClick={() => onDelete(offer)}><Trash2 className="text-destructive" /></Button>
        </div>
      ) },
  ];
}
