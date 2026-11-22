import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { productImageTypes } from '@/data/product-images';
import { OfferError, OfferField } from './offer-field';
import type { OfferFormValues } from './offer-form-schema';

export function OfferImageField({ imageUrl }: { imageUrl?: string }) {
  const t = useTranslations('admin.offers');
  const { setValue, formState: { errors } } = useFormContext<OfferFormValues>();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string>();
  const source = preview ?? imageUrl;

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return (
    <fieldset className="min-w-0 space-y-3 rounded-xl border p-4">
      <legend className="px-2 font-semibold">{t('image')}</legend>
      {source && (
        <div className="relative h-32 w-full max-w-48 overflow-hidden rounded-lg border bg-muted">
          <Image src={source} alt="" fill unoptimized className="object-contain" />
        </div>
      )}
      <OfferField label={t(imageUrl ? 'replaceImage' : 'chooseImage')}>
        <Input name="image" ref={input} type="file" accept={productImageTypes.join(',')} aria-invalid={Boolean(errors.image)}
          onChange={(event) => {
            const file = event.target.files?.[0];
            setValue('image', file, { shouldDirty: true, shouldValidate: Boolean(errors.image) });
            setPreview(file ? URL.createObjectURL(file) : undefined);
          }} />
      </OfferField>
      <OfferError code={errors.image?.message} />
      <p className="text-sm text-muted-foreground">{t('imageHelp')}</p>
      {preview && <Button type="button" variant="outline" size="sm" onClick={() => {
        if (input.current) input.current.value = '';
        setValue('image', undefined, { shouldDirty: true, shouldValidate: Boolean(errors.image) });
        setPreview(undefined);
      }}>{t('clearImage')}</Button>}
    </fieldset>
  );
}
