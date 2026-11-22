import { useLocale, useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { adminCategories } from '@/data/admin-categories';
import type { Locale } from '@/utils/i18n/routing';
import { Field } from './product-form-fields';
import type { useProductCode } from './use-product-code';

type Props = ReturnType<typeof useProductCode> & { categorySlug: string; sku: string; loading: boolean };

export function ProductCodeFields({ categorySlug, sku, loading, pendingCategory, setPendingCategory, generatingCode, regenerateCode, updateCategory }: Props) {
  const t = useTranslations('admin');
  const locale = useLocale() as Locale;
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t('category')}>
          <select
            required
            disabled={loading || generatingCode}
            value={categorySlug}
            onChange={(event) => updateCategory(event.target.value)}
            className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
          >
            <option value="">{t('chooseCategory')}</option>
            {adminCategories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name[locale]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('productCode')}>
          <Input disabled value={sku || '—'} />
          <span className="block text-xs font-normal text-muted-foreground">
            {t('generatedAutomatically')}
          </span>
        </Field>
      </div>
      <AlertDialog open={pendingCategory !== null} onOpenChange={(open) => { if (!open && !generatingCode) setPendingCategory(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('changeCategoryTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('codeChangeWarning')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={generatingCode}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={generatingCode} onClick={regenerateCode}>{generatingCode ? t('generatingCode') : t('confirmCodeChange')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
