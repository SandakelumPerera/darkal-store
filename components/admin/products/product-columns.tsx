import Image from 'next/image';
import { Package, Pencil, Trash2 } from 'lucide-react';
import type { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { AdminProduct } from '@/data/admin-product';
import { Link, type Locale } from '@/utils/i18n/routing';
import type { DataTableColumn } from '../data-table/use-data-table';
import { DataTableActionsSkeleton } from '../data-table/data-table-skeleton';

type Options = {
  t: ReturnType<typeof useTranslations<'admin.product'>>;
  actionsLabel: string;
  locale: Locale;
  money: Intl.NumberFormat;
  loading: boolean;
  onDelete: (product: AdminProduct) => void;
  onAvailabilityChange: (product: AdminProduct, availability: boolean) => void;
};

const optionColors = [
  'bg-blue-500/10 text-blue-700 dark:text-blue-300',
  'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  'bg-teal-500/10 text-teal-700 dark:text-teal-300',
];

export function productColumns({ t, actionsLabel, locale, money, loading, onDelete, onAvailabilityChange }: Options): DataTableColumn<AdminProduct>[] {
  const name = (product: AdminProduct) => product.name?.[locale] ?? product.description[locale];
  const collator = new Intl.Collator(locale, { numeric: true });

  return [
    {
      id: 'product',
      header: t('product'),
      accessorFn: name,
      meta: { skeleton: (
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 shrink-0" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ) },
      sortFn: (a, b) => collator.compare(name(a.original), name(b.original)),
      cell: ({ row: { original: product } }) => (
        <div className="flex items-center gap-3">
          {product.product_image_urls[0] ? (
            <Image unoptimized width={44} height={44} src={product.product_image_urls[0]} alt="" className="size-11 rounded-md border object-cover" />
          ) : (
            <div className="grid size-11 place-items-center rounded-md bg-muted"><Package className="size-5" /></div>
          )}
          <div>
            <p className="font-medium">{name(product)}</p>
            <p className="text-xs text-muted-foreground">{product.sku}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'category',
      header: t('category'),
      accessorFn: (product) => product.category.en,
      filterFn: 'equals',
      sortFn: (a, b) => collator.compare(a.original.category[locale], b.original.category[locale]),
      cell: ({ row }) => row.original.category[locale],
    },
    {
      id: 'options',
      header: t('options'),
      meta: { skeleton: (
        <div className="flex flex-wrap gap-1.5">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
      ) },
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(row.original.available_options).map(([quantity, price], index) => (
            <span key={quantity} className={`rounded-full px-2 py-1 text-xs font-medium ${optionColors[index % optionColors.length]}`}>
              {quantity}: {money.format(price / 1000)}
            </span>
          ))}
        </div>
      ),
    },
    {
      id: 'availability',
      header: t('status'),
      meta: { skeleton: (
        <div className="inline-flex items-center gap-2">
          <Skeleton className="h-6 w-11 rounded-full" />
          <Skeleton className="h-3 w-6" />
        </div>
      ) },
      accessorKey: 'availability',
      filterFn: 'equals',
      cell: ({ row: { original: product } }) => (
        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={product.availability}
            aria-label={t('toggleAvailability', { sku: product.sku })}
            disabled={loading}
            onClick={() => onAvailabilityChange(product, !product.availability)}
            className={`relative h-6 w-11 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${product.availability ? 'bg-emerald-600' : 'bg-muted-foreground/40'}`}
          >
            <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform ${product.availability ? 'start-[22px]' : 'start-0.5'}`} />
          </button>
          <span className="text-xs font-medium">{product.availability ? t('on') : t('off')}</span>
        </div>
      ),
    },
    {
      id: 'actions',
      header: actionsLabel,
      meta: { align: 'end', skeleton: <DataTableActionsSkeleton withLabels /> },
      cell: ({ row: { original: product } }) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" aria-label={t('edit', { sku: product.sku })} nativeButton={false} render={<Link href={`/admin/products/${product._id}/edit`} />}>
            <Pencil /><span className="hidden sm:inline">{t('editAction')}</span>
          </Button>
          <Button variant="ghost" size="sm" aria-label={t('delete', { sku: product.sku })} disabled={loading} onClick={() => onDelete(product)}>
            <Trash2 className="text-destructive" /><span className="hidden text-destructive sm:inline">{t('deleteAction')}</span>
          </Button>
        </div>
      ),
    },
    { accessorKey: 'featured', filterFn: 'equals' },
  ];
}

export function matchesProductSearch(product: AdminProduct, query: string, locale: Locale) {
  return [
    product.sku, product.name?.en, product.name?.ar,
    product.description.en, product.description.ar, product.category.en, product.category.ar,
  ].some((value) => value?.toLocaleLowerCase(locale).includes(query));
}
