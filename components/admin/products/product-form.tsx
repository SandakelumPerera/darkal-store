import type { FormEventHandler } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductCodeFields } from './product-code-fields';
import { Checkbox, Field, LocalizedFields } from './product-form-fields';
import { ProductImageUpload } from './product-image-upload';
import { ProductOptions } from './product-options';
import type { useProductForm } from './use-product-form';

type Props = {
  state: ReturnType<typeof useProductForm>;
  editing: boolean;
  loading: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
};

export function ProductForm({ state, editing, loading, onSubmit, onClose }: Props) {
  const t = useTranslations('admin');
  const { form, update, code, updateImages, updateExistingImages, updateOption, addOption, removeOption } = state;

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
          disabled={loading}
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

        <ProductCodeFields {...code} categorySlug={form.categorySlug} sku={form.sku} loading={loading} />

        <ProductOptions options={form.options} updateOption={updateOption} addOption={addOption} removeOption={removeOption} />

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
          disabled={loading || code.generatingCode || !form.sku}
          className="bg-brand hover:bg-brand-hover"
        >
          {loading ? t('saving') : t('save')}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
