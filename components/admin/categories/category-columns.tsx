import { Pencil, Trash2 } from 'lucide-react';
import type { useTranslations } from 'next-intl';
import type { ManagedCategory } from '@/data/category';
import { CategoryImage } from '@/components/shared/category-image';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import type { DataTableColumn } from '../data-table/use-data-table';

type Options = {
  t: ReturnType<typeof useTranslations<'admin.categories'>>;
  actionsLabel: string;
  locale: 'en' | 'ar';
  busy: boolean;
  onDelete: (category: ManagedCategory) => void;
};

export function categoryColumns({ t, actionsLabel, locale, busy, onDelete }: Options): DataTableColumn<ManagedCategory>[] {
  const english = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  const arabic = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });
  return [
    {
      id: 'image', header: t('imageColumn'), enableSorting: false,
      cell: ({ row }) => <div className="relative size-11 overflow-hidden rounded-md border">
        <CategoryImage src={row.original.image} blurDataURL={row.original.imageBlurDataURL} alt="" sizes="44px" className="object-cover" />
      </div>,
    },
    {
      id: 'nameEn', header: t('nameEn'), accessorFn: category => category.name.en,
      sortFn: (a, b) => english.compare(a.original.name.en, b.original.name.en),
      cell: ({ row }) => <span dir="ltr" className="inline-block font-medium">{row.original.name.en}</span>,
    },
    {
      id: 'nameAr', header: t('nameAr'), accessorFn: category => category.name.ar,
      sortFn: (a, b) => arabic.compare(a.original.name.ar, b.original.name.ar),
      cell: ({ row }) => <span dir="rtl" className="inline-block font-medium">{row.original.name.ar}</span>,
    },
    {
      accessorKey: 'code', header: t('code'),
      sortFn: (a, b) => english.compare(a.original.code, b.original.code),
      cell: ({ row }) => <span dir="ltr" className="inline-block">{row.original.code}</span>,
    },
    {
      accessorKey: 'enabled', header: t('enabled'),
      sortFn: (a, b) => Number(a.original.enabled) - Number(b.original.enabled),
      cell: ({ row }) => row.original.enabled ? t('yes') : t('no'),
    },
    {
      accessorKey: 'sortOrder', header: t('sortOrder'),
      sortFn: (a, b) => a.original.sortOrder - b.original.sortOrder,
    },
    {
      id: 'actions', header: actionsLabel, enableSorting: false, meta: { align: 'end' },
      cell: ({ row: { original: category } }) => <div className="flex justify-end gap-1">
        <Button variant="ghost" size="sm" aria-label={t('editCategory', { name: category.name[locale] })}
          nativeButton={false} render={<Link href={`/admin/categories/${category._id}/edit`} />}>
          <Pencil /><span className="hidden sm:inline">{t('edit')}</span>
        </Button>
        <Button variant="ghost" size="sm" aria-label={t('deleteCategory', { name: category.name[locale] })}
          disabled={busy} onClick={() => onDelete(category)}>
          <Trash2 className="text-destructive" /><span className="hidden text-destructive sm:inline">{t('delete')}</span>
        </Button>
      </div>,
    },
  ];
}
