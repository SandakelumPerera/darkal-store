import { Pencil, Trash2 } from 'lucide-react';
import type { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/utils/i18n/routing';
import { formatPrice } from '@/utils/money';
import type { AdminDiscountCode } from '@/data/discount-code';
import type { DataTableColumn } from '../data-table/use-data-table';
import { DataTableActionsSkeleton } from '../data-table/data-table-skeleton';
import { discountCodesPath } from './discount-code-api';

type Options = {
  t: ReturnType<typeof useTranslations<'admin.discount.codes'>>;
  actionsLabel: string;
  expiryLabel: string;
  locale: string;
  now: number;
  busy: boolean;
  onDelete: (entry: AdminDiscountCode) => void;
};

export function discountCodeColumns({
  t,
  actionsLabel,
  expiryLabel,
  locale,
  now,
  busy,
  onDelete,
}: Options): DataTableColumn<AdminDiscountCode>[] {
  const date = new Intl.DateTimeFormat(locale, {
    numberingSystem: 'latn',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const percentage = new Intl.NumberFormat(locale, {
    numberingSystem: 'latn',
    style: 'percent',
  });

  return [
    {
      accessorKey: 'code',
      header: t('code'),
      meta: { skeleton: <Skeleton className="h-4 w-28" /> },
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-2">
          <bdi
            className={`font-semibold ${Date.parse(row.original.expiresAt) <= now || !row.original.isActive ? 'line-through' : ''}`}
          >
            {row.original.code}
          </bdi>
          {Date.parse(row.original.expiresAt) <= now && (
            <Badge variant="destructive" className="bg-destructive text-white">{t('expired')}</Badge>
          )}
          {!row.original.isActive && (
            <Badge className="bg-gray-600 text-white">{t('disabled')}</Badge>
          )}
        </span>
      ),
    },
    {
      id: 'description',
      accessorFn: (entry) => entry.description[locale === 'ar' ? 'ar' : 'en'],
      header: t('description'),
      cell: ({ row: { original: entry } }) => (
        <div className="max-w-64 text-sm" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
          {entry.description[locale === 'ar' ? 'ar' : 'en']}
        </div>
      ),
    },
    {
      accessorKey: 'type',
      header: t('type'),
      filterFn: 'equals',
    },
    {
      id: 'value',
      accessorFn: (entry) => entry.value,
      header: t('value'),
      meta: { skeleton: <Skeleton className="h-4 w-14" /> },
      cell: ({ row: { original: entry } }) =>
        t('valueOff', {
          value:
            entry.type === 'percentage'
              ? percentage.format(entry.value / 100)
              : formatPrice(entry.value, locale),
        }),
    },
    {
      accessorKey: 'minimumSubtotalFils',
      header: t('minimumSubtotal'),
      meta: { skeleton: <Skeleton className="h-4 w-16" /> },
      cell: ({ row }) => formatPrice(row.original.minimumSubtotalFils, locale),
    },
    {
      accessorKey: 'isActive',
      header: t('status'),
      filterFn: (row, _columnId, value: string) => {
        const entry = row.original;
        const expired = Date.parse(entry.expiresAt) <= now;
        return value === 'expired'
          ? expired
          : value === 'inactive'
            ? !entry.isActive && !expired
            : entry.isActive && !expired;
      },
    },
    {
      id: 'expiresAt',
      accessorFn: (entry) => Date.parse(entry.expiresAt),
      header: expiryLabel,
      meta: { skeleton: <Skeleton className="h-4 w-40" /> },
      cell: ({ row: { original: entry } }) => (
        <div className="whitespace-nowrap">
          <time dateTime={entry.expiresAt}>
            {date.format(new Date(entry.expiresAt))}
          </time>
          {Date.parse(entry.expiresAt) <= now && (
            <div className="text-xs text-muted-foreground">{t('expired')}</div>
          )}
        </div>
      ),
    },
    {
      id: 'actions',
      header: actionsLabel,
      meta: { align: 'end', skeleton: <DataTableActionsSkeleton /> },
      cell: ({ row: { original: entry } }) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('editCode', { code: entry.code })}
            nativeButton={false}
            render={<Link href={`${discountCodesPath}/${entry._id}/edit`} />}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('deleteCode', { code: entry.code })}
            disabled={busy}
            onClick={() => onDelete(entry)}
          >
            <Trash2 className="text-destructive" />
          </Button>
        </div>
      ),
    },
  ];
}
