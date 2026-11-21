'use client';

import { useCallback, useEffect, useState, type Dispatch, type FormEventHandler, type SetStateAction } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { adminCategories } from '@/data/admin-categories';
import { calculateOptionPrice, validPercentage } from '@/utils/option-pricing';
import { formatPrice } from '@/utils/money';
import { ProductImageUpload } from './product-image-upload';
import {
  createPriceOption,
  type Locale,
  type PriceOption,
  type ProductFormState,
} from './admin-types';

type Props = {
  form: ProductFormState;
  setForm: Dispatch<SetStateAction<ProductFormState>>;
  editing: boolean;
  productId?: string;
  loading: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
};

export function ProductForm({
  form,
  setForm,
  editing,
  productId,
  loading,
  onSubmit,
  onClose,
}: Props) {
  const t = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [pendingCategory, setPendingCategory] = useState<string | null>(null);
  const [codeChangeApproved, setCodeChangeApproved] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);

  const generateCode = useCallback(async (categorySlug: string, confirmed: boolean, signal?: AbortSignal) => {
    try {
      const query = new URLSearchParams({ categorySlug });
      if (productId) query.set('productId', productId);
      const response = await fetch(`/api/admin/products?${query}`, { cache: 'no-store', signal });
      const body = await response.json() as { sku?: string; error?: string };
      if (!response.ok || !body.sku) throw new Error(body.error ?? t('codeGenerationFailed'));
      const sku = body.sku;
      setForm((current) => confirmed || current.categorySlug === categorySlug ? { ...current, categorySlug, sku, skuChangeConfirmed: confirmed } : current);
      return true;
    } catch (error) {
      if (signal?.aborted) return false;
      toast.add({ type: 'error', title: t('codeGenerationFailed'), description: error instanceof Error ? error.message : undefined });
      return false;
    }
  }, [setForm, t, productId]);

  useEffect(() => {
    if (editing || !form.categorySlug) return;
    const controller = new AbortController();
    void generateCode(form.categorySlug, false, controller.signal);
    return () => controller.abort();
  }, [editing, form.categorySlug, generateCode]);

  async function changeCategoryWithCode(categorySlug: string) {
    setGeneratingCode(true);
    await generateCode(categorySlug, true);
    setGeneratingCode(false);
  }

  async function regenerateCode() {
    if (!pendingCategory) return;
    setCodeChangeApproved(true);
    setPendingCategory(null);
    await changeCategoryWithCode(pendingCategory);
  }
  const update = <K extends keyof ProductFormState>(
    key: K,
    value: ProductFormState[K],
  ) => setForm((current) => ({ ...current, [key]: value }));
  const updateImages = useCallback(
    (images: File[]) => setForm((current) => ({ ...current, images })),
    [setForm],
  );
  const updateExistingImages = useCallback(
    (existingImages: string[]) => setForm((current) => ({ ...current, existingImages })),
    [setForm],
  );

  function updateOption<K extends keyof PriceOption>(id: number, key: K, value: PriceOption[K]) {
    update(
      'options',
      form.options.map((option) =>
        option.id === id ? { ...option, [key]: value } : option,
      ),
    );
  }

  function updateCategory(categorySlug: string) {
    if (categorySlug === form.categorySlug) return;
    if (editing) {
      if (!categorySlug) return;
      if (codeChangeApproved) {
        void changeCategoryWithCode(categorySlug);
      } else {
        setPendingCategory(categorySlug);
      }
      return;
    }
    setForm((current) => ({ ...current, categorySlug, sku: '', skuChangeConfirmed: false }));
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"
    >
      <div className="mb-7 flex items-center justify-between">
        <div>
          <p className="text-sm text-brand-readable">{t('productDetails')}</p>
          <h2 className="text-xl font-semibold">
            {editing ? t('editProduct') : t('addProduct')}
          </h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('close')}
          onClick={onClose}
        >
          <X />
        </Button>
      </div>

      <div className="space-y-7">
        <LocalizedFields
          legend={t('productName')}
          english={form.nameEn}
          arabic={form.nameAr}
          englishPlaceholder={t('nameEnglishPlaceholder')}
          arabicPlaceholder={t('nameArabicPlaceholder')}
          onEnglish={(value) => update('nameEn', value)}
          onArabic={(value) => update('nameAr', value)}
        />
        <LocalizedFields
          legend={t('description')}
          english={form.descriptionEn}
          arabic={form.descriptionAr}
          englishPlaceholder={t('descriptionEnglishPlaceholder')}
          arabicPlaceholder={t('descriptionArabicPlaceholder')}
          onEnglish={(value) => update('descriptionEn', value)}
          onArabic={(value) => update('descriptionAr', value)}
        />

        <div className="grid gap-5 md:grid-cols-2">
          <Field label={t('category')}>
            <select
              required
              disabled={loading || generatingCode}
              value={form.categorySlug}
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
            <Input disabled value={form.sku || '—'} />
            <span className="block text-xs font-normal text-muted-foreground">
              {t('generatedAutomatically')}
            </span>
          </Field>
        </div>

        <fieldset className="space-y-3 rounded-xl border p-4">
          <legend className="px-2 font-semibold">
            {t('quantitiesAndPrices')}
          </legend>
          {form.options.map((option) => (
            <div
              key={option.id}
              className="grid grid-cols-[1fr_1fr_auto] gap-2"
            >
              <Input
                required
                placeholder={t('quantityPlaceholder')}
                value={option.quantity}
                onChange={(event) =>
                  updateOption(option.id, 'quantity', event.target.value)
                }
              />
              <Input
                required
                type="number"
                min="0"
                step="0.001"
                placeholder={t('pricePlaceholder')}
                value={option.price}
                onChange={(event) =>
                  updateOption(option.id, 'price', event.target.value)
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={form.options.length === 1}
                aria-label={t('removeOption')}
                onClick={() =>
                  update(
                    'options',
                    form.options.filter((item) => item.id !== option.id),
                  )
                }
              >
                <Trash2 />
              </Button>
              <div className="col-span-full space-y-2 text-sm">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={option.enabled} onChange={(e) => updateOption(option.id, 'enabled', e.target.checked)} />
                  {t('enableDiscount')}
                </label>
                {option.enabled && (
                  <div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2">
                    <Field label={t('discountPercentage')}>
                      <Input type="number" min={1} max={99} step={1} required value={option.percentage}
                        onChange={(e) => updateOption(option.id, 'percentage', e.target.value)} />
                      {!validPercentage(Number(option.percentage)) && <span className="text-destructive">{t('invalidPercentage')}</span>}
                    </Field>
                    <div className="space-y-2">
                      <label className="inline-flex items-center gap-2">
                        <input type="checkbox" checked={option.indefinite} onChange={(e) => updateOption(option.id, 'indefinite', e.target.checked)} />
                        {t('noExpiration')}
                      </label>
                      {!option.indefinite && <Field label={t('expiresAt')}>
                        <Input type="datetime-local" required step="any" value={option.expiry} onChange={(e) => updateOption(option.id, 'expiry', e.target.value)} />
                        {!Number.isFinite(Date.parse(option.expiry)) && <span className="text-destructive">{t('invalidExpiry')}</span>}
                      </Field>}
                    </div>
                    <PricePreview option={option} locale={locale} />
                  </div>
                )}
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              update('options', [...form.options, createPriceOption()])
            }
          >
            <Plus /> {t('addOption')}
          </Button>
        </fieldset>

        <fieldset className="rounded-xl border p-4">
          <legend className="px-2 font-semibold">{t('images')}</legend>
          <p className="mb-3 text-sm text-muted-foreground">{t('imagesHelp')}</p>
          <ProductImageUpload
            existingImages={form.existingImages}
            onExistingImagesChange={updateExistingImages}
            onFilesChange={updateImages}
            disabled={loading}
          />
        </fieldset>

        <fieldset className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
          <legend className="px-2 font-semibold">{t('notes')}</legend>
          <Field label={t('english')}>
            <textarea
              className="min-h-24 w-full rounded-md border bg-transparent p-2.5 text-sm"
              placeholder={t('notesEnglishPlaceholder')}
              value={form.notesEn}
              onChange={(event) => update('notesEn', event.target.value)}
            />
          </Field>
          <Field label={t('arabic')}>
            <textarea
              dir="rtl"
              className="min-h-24 w-full rounded-md border bg-transparent p-2.5 text-sm"
              placeholder={t('notesArabicPlaceholder')}
              value={form.notesAr}
              onChange={(event) => update('notesAr', event.target.value)}
            />
          </Field>
        </fieldset>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <Checkbox
          label={t('availableQuestion')}
          checked={form.availability}
          onChange={(value) => update('availability', value)}
        />
        <Checkbox
          label={t('featuredQuestion')}
          hint={t('featuredHelp')}
          checked={form.featured}
          onChange={(value) => update('featured', value)}
        />
      </div>
      <div className="mt-7 flex gap-2">
        <Button
          type="submit"
          disabled={loading || generatingCode || !form.sku}
          className="bg-brand hover:bg-brand-hover"
        >
          {loading ? t('saving') : t('save')}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('cancel')}
        </Button>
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
    </form>
  );
}

function PricePreview({ option, locale }: { option: PriceOption; locale: Locale }) {
  const t = useTranslations('admin');
  const original = Math.round(Number(option.price) * 1000);
  if (!option.price || !Number.isSafeInteger(original) || original < 0) return null;
  const price = calculateOptionPrice(original, {
    isActive: option.enabled, percentage: Number(option.percentage),
    expiresAt: option.indefinite ? null : new Date(option.expiry),
  });
  return <p aria-live="polite" className="sm:col-span-2">
    {t('sellingPrice')} {price.hasDiscount && <del className="text-muted-foreground">{formatPrice(original, locale)}</del>}{' '}
    <strong>{formatPrice(price.finalPrice, locale)}</strong>
  </p>;
}

function LocalizedFields({
  legend,
  english,
  arabic,
  englishPlaceholder,
  arabicPlaceholder,
  onEnglish,
  onArabic,
}: {
  legend: string;
  english: string;
  arabic: string;
  englishPlaceholder: string;
  arabicPlaceholder: string;
  onEnglish: (value: string) => void;
  onArabic: (value: string) => void;
}) {
  const t = useTranslations('admin');
  return (
    <fieldset className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
      <legend className="px-2 font-semibold">{legend}</legend>
      <Field label={t('english')}>
        <Input
          required
          placeholder={englishPlaceholder}
          value={english}
          onChange={(event) => onEnglish(event.target.value)}
        />
      </Field>
      <Field label={t('arabic')}>
        <Input
          dir="rtl"
          required
          placeholder={arabicPlaceholder}
          value={arabic}
          onChange={(event) => onArabic(event.target.value)}
        />
      </Field>
    </fieldset>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

function Checkbox({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-3 rounded-lg border p-3 font-medium">
      <input
        type="checkbox"
        className="mt-1 size-4 accent-[var(--brand)]"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        {label}
        {hint && (
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}
