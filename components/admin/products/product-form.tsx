import { CharacterCount } from '@/components/shared/character-count';
import { maxProductNotesLength } from '@/data/product-limits';
import { useState, type FormEventHandler } from 'react';
import { normalizeInputDigits } from '@/utils/input-digits';
import { useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { PendingLabel } from '../admin-status';
import { ProductCodeFields } from './product-code-fields';
import {
  Field,
  FieldMessage,
  LocalizedFields,
  ProductCheckbox,
} from './product-form-fields';
import { CatalogImageField } from '@/components/admin/catalog-image-field';
import { ProductOptions } from './product-options';
import type { ProductFormState } from './product-form-schema';
import type { useProductCode } from './use-product-code';

type Props = {
  code: ReturnType<typeof useProductCode>;
  editing: boolean;
  submitting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export function ProductForm({ code, editing, submitting, onSubmit }: Props) {
  const t = useTranslations('admin.product');
  const common = useTranslations('admin.common');
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ProductFormState>();
  const [notesEn, notesAr] = useWatch({
    control,
    name: ['notesEn', 'notesAr'],
  });
  const [preparingImages, setPreparingImages] = useState(false);
  const waitingForCode = code.generatingCode;

  return (
    <form
      noValidate
      aria-busy={submitting}
      onSubmit={(event) => {
        if (waitingForCode || preparingImages) event.preventDefault();
        else onSubmit(event);
      }}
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
          variant="ghost"
          size="icon"
          disabled={submitting}
          aria-label={common('close')}
          nativeButton={false}
          render={<Link href="/admin/products" replace />}
        >
          <X />
        </Button>
      </div>

      <fieldset disabled={submitting} className="min-w-0">
        <div className="space-y-7">
          <LocalizedFields
            legend={t('productName')}
            name="name"
            placeholders={{
              en: t('nameEnglishPlaceholder'),
              ar: t('nameArabicPlaceholder'),
            }}
          />
          <LocalizedFields
            legend={t('description')}
            name="description"
            placeholders={{
              en: t('descriptionEnglishPlaceholder'),
              ar: t('descriptionArabicPlaceholder'),
            }}
          />
          <ProductCodeFields {...code} editing={editing} />
          <ProductOptions />
          <ProductImage
            disabled={submitting}
            onPendingChange={setPreparingImages}
          />

          <fieldset className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
            <legend className="px-2 font-semibold">{t('notes')}</legend>
            <Field label={common('english')} error={errors.notesEn?.message}>
              <textarea
                onInputCapture={normalizeInputDigits}
                className="min-h-24 w-full rounded-md border bg-transparent p-2.5 text-sm"
                placeholder={t('notesEnglishPlaceholder')}
                maxLength={maxProductNotesLength}
                aria-describedby="product-notes-en-count"
                aria-invalid={Boolean(errors.notesEn)}
                {...register('notesEn')}
              />
              <CharacterCount
                id="product-notes-en-count"
                count={(notesEn ?? '').length}
                max={maxProductNotesLength}
              />
            </Field>
            <Field label={common('arabic')} error={errors.notesAr?.message}>
              <textarea
                onInputCapture={normalizeInputDigits}
                dir="rtl"
                className="min-h-24 w-full rounded-md border bg-transparent p-2.5 text-sm"
                placeholder={t('notesArabicPlaceholder')}
                maxLength={maxProductNotesLength}
                aria-describedby="product-notes-ar-count"
                aria-invalid={Boolean(errors.notesAr)}
                {...register('notesAr')}
              />
              <CharacterCount
                id="product-notes-ar-count"
                count={(notesAr ?? '').length}
                max={maxProductNotesLength}
              />
            </Field>
          </fieldset>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <ProductCheckbox name="availability" label={t('availableQuestion')} />
          <ProductCheckbox
            name="featured"
            label={t('featuredQuestion')}
            hint={t('featuredHelp')}
          />
        </div>
      </fieldset>

      <div className="mt-7 flex gap-2">
        <Button
          type="submit"
          disabled={submitting || waitingForCode || preparingImages}
          className="bg-brand hover:bg-brand-hover"
        >
          {submitting || preparingImages ? (
            <PendingLabel>
              {t(submitting ? 'saving' : 'preparingImages')}
            </PendingLabel>
          ) : (
            t('save')
          )}
        </Button>
        <Button
          variant="outline"
          disabled={submitting}
          nativeButton={false}
          render={<Link href="/admin/products" replace />}
        >
          {common('cancel')}
        </Button>
      </div>
    </form>
  );
}

function ProductImage({
  disabled,
  onPendingChange,
}: {
  disabled: boolean;
  onPendingChange: (pending: boolean) => void;
}) {
  const t = useTranslations('admin.product');
  const {
    control,
    setValue,
    formState: { errors },
  } = useFormContext<ProductFormState>();
  const [file, savedImage] = useWatch({ control, name: ['image', 'savedImage'] });
  const imageError = errors.image?.message;

  return (
    <fieldset className="min-w-0 rounded-xl border p-4">
      <legend className="px-2 font-semibold">{t('images')}</legend>
      <CatalogImageField
        file={file}
        savedSrc={savedImage}
        invalid={Boolean(imageError)}
        onChange={(image) => setValue('image', image, { shouldDirty: true, shouldValidate: true })}
        onPendingChange={onPendingChange}
        disabled={disabled}
      />
      <FieldMessage message={imageError} />
    </fieldset>
  );
}
