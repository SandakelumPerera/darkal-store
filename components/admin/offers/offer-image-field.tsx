import { useEffect, useRef, useState } from 'react';
import { CatalogImage } from '@/components/shared/catalog-image';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';
import { useDropzone } from '@uploadthing/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { maxProductImageBytes, productImageTypes } from '@/data/product-images';
import { OfferError, OfferField } from './offer-field';
import type { OfferFormValues } from './offer-form-schema';

export function OfferImageField({ imageUrl }: { imageUrl?: string }) {
  const t = useTranslations('admin.offers');
  const { setValue, setError, clearErrors, formState: { errors, isSubmitting } } = useFormContext<OfferFormValues>();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string>();
  const source = preview ?? imageUrl;
  function selectImage(file?: File) {
    if (file && file.size > maxProductImageBytes) {
      setError('image', { message: 'imageTooLarge' });
      return;
    }
    if (file) clearErrors('image');
    setValue('image', file, { shouldDirty: true, shouldValidate: Boolean(errors.image) });
    setPreview(file ? URL.createObjectURL(file) : undefined);
  }
  const { getRootProps } = useDropzone({
    disabled: isSubmitting,
    multiple: false,
    accept: Object.fromEntries(productImageTypes.map((type) => [type, []])),
    onDrop: (files) => {
      if (files[0]) {
        if (input.current) input.current.value = '';
        selectImage(files[0]);
      }
    },
  });
  const { ref, onDragEnter, onDragOver, onDragLeave, onDrop } = getRootProps();

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return (
    <fieldset className="min-w-0 space-y-3 rounded-xl border p-4">
      <legend className="px-2 font-semibold">{t('image')}</legend>
      {source && (
        <div className="relative h-32 w-full max-w-48 overflow-hidden rounded-lg border bg-muted">
          <CatalogImage src={imageUrl} previewSrc={preview} alt="" sizes="192px" className="object-contain" />
        </div>
      )}
      <div ref={ref} onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
        <OfferField label={t(imageUrl ? 'replaceImage' : 'chooseImage')}>
          <Input name="image" ref={input} type="file" accept={productImageTypes.join(',')} aria-invalid={Boolean(errors.image)}
            onChange={(event) => selectImage(event.target.files?.[0])} />
        </OfferField>
      </div>
      <OfferError code={errors.image?.message} />
      <p className="text-sm text-muted-foreground">{t('imageHelp')}</p>
      {preview && <Button type="button" variant="outline" size="sm" onClick={() => {
        if (input.current) input.current.value = '';
        selectImage();
      }}>{t('clearImage')}</Button>}
    </fieldset>
  );
}
