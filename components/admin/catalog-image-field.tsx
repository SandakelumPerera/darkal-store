'use client';

import { useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { CatalogImage } from '@/components/shared/catalog-image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { maxProductImageBytes, productImageTypes } from '@/data/product-images';
import { prepareCatalogImage } from '@/components/admin/prepare-catalog-upload';

type Props = {
  file?: File;
  savedSrc?: string;
  blurDataURL?: string;
  onChange: (file?: File) => void;
  onPendingChange: (pending: boolean) => void;
  disabled?: boolean;
  invalid?: boolean;
};

export function CatalogImageField({ file, savedSrc, blurDataURL, onChange, onPendingChange, disabled, invalid }: Props) {
  const t = useTranslations('admin.imagePicker');
  const format = useFormatter();
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  const [optimized, setOptimized] = useState<File>();
  const [error, setError] = useState<'invalid' | 'tooLarge'>();
  const [pending, setPending] = useState(false);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  async function pick(selected: File) {
    if (!selected.size || !productImageTypes.includes(selected.type)) {
      setError('invalid');
      return;
    }
    if (selected.size > maxProductImageBytes) {
      setError('tooLarge');
      return;
    }
    setError(undefined);
    setOptimized(undefined);
    setPreview({ file: selected, url: URL.createObjectURL(selected) });
    onChange(selected);
    setPending(true);
    onPendingChange(true);
    try {
      const prepared = await prepareCatalogImage(selected);
      if (prepared !== selected) setOptimized(prepared);
    } finally {
      setPending(false);
      onPendingChange(false);
    }
  }

  const locked = disabled || pending;
  const previewUrl = file && preview?.file === file ? preview.url : undefined;
  const size = (bytes: number) => format.number(bytes / 1024, { maximumFractionDigits: 1 });
  return (
    <div className="flex min-w-0 flex-col gap-3" aria-busy={pending}>
      {(file || savedSrc) && (
        <div className="relative aspect-square w-32 overflow-hidden rounded-lg border bg-muted">
          <CatalogImage src={savedSrc} previewSrc={previewUrl} blurDataURL={previewUrl ? undefined : blurDataURL}
            alt="" sizes="128px" className="object-contain" />
        </div>
      )}
      <label className="flex min-w-0 flex-col gap-2 text-sm font-medium" data-invalid={Boolean(error) || invalid} data-disabled={locked}>
        {t(savedSrc ? 'replace' : 'choose')}
        <Input type="file" accept={productImageTypes.join(',')} disabled={locked} aria-invalid={Boolean(error) || invalid}
          onChange={({ currentTarget }) => {
            const selected = currentTarget.files?.[0];
            currentTarget.value = '';
            if (selected) void pick(selected);
          }} />
      </label>
      <p className="text-sm text-muted-foreground">{t('help')}</p>
      {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
      {pending && <p role="status" className="flex items-center gap-2 text-sm"><Spinner />{t('preparing')}</p>}
      {file && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted-foreground">
            {optimized ? t('optimizedSize', { original: size(file.size), optimized: size(optimized.size) })
              : t('originalSize', { size: size(file.size) })}
          </p>
          <Button type="button" variant="outline" size="sm" disabled={locked} onClick={() => {
            setError(undefined);
            setOptimized(undefined);
            setPreview(undefined);
            onChange(undefined);
          }}>{t('cancel')}</Button>
        </div>
      )}
    </div>
  );
}
