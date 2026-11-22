import { useFormContext } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { PendingLabel } from '../admin-status';
import type { ProductFormState } from './product-form-schema';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { adminCategories } from '@/data/admin-categories';
import type { Locale } from '@/utils/i18n/routing';
import { Field } from './product-form-fields';
import type { useProductCode } from './use-product-code';

type Props = ReturnType<typeof useProductCode> & { editing: boolean };

export function ProductCodeFields({ categorySlug, sku, editing, pendingCategory, setPendingCategory, generatingCode, regenerateCode, updateCategory, retryCode }: Props) {
  const t = useTranslations('admin.product');
  const common = useTranslations('admin.common');
  const { register, formState: { errors } } = useFormContext<ProductFormState>();
  const locale = useLocale() as Locale;
  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t('category')} error={errors.categorySlug?.message}>
          <select
            required
            {...register('categorySlug')}
            aria-invalid={Boolean(errors.categorySlug)}
            disabled={editing && generatingCode}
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
        <Field label={t('productCode')} error={errors.sku?.message}>
          <Input disabled value={sku || '—'} />
          <span className="block text-xs font-normal text-muted-foreground">
            {t('generatedAutomatically')}
          </span>
          {generatingCode && <span role="status" className="flex items-center gap-2 text-xs"><PendingLabel>{t('generatingCode')}</PendingLabel></span>}
          {!editing && categorySlug && !sku && !generatingCode && (
            <Button type="button" variant="outline" size="sm" onClick={retryCode}>{t('generateNewCode')}</Button>
          )}
        </Field>
      </div>
      <AlertDialog open={pendingCategory !== null} onOpenChange={(open) => { if (!open && !generatingCode) setPendingCategory(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('changeCategoryTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('codeChangeWarning')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={generatingCode}>{common('cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={generatingCode} onClick={regenerateCode}>{generatingCode ? t('generatingCode') : t('confirmCodeChange')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
