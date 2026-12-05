'use client';

import { useCallback, useMemo } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import {
  localAdapter,
  type LocalUploadResult,
  type UploadItem,
} from '@uploadcn/core';
import { useUploader } from '@uploadcn/react';
import { XIcon } from 'lucide-react';
import { maxProductImages, maxProductImageBytes, productImageTypes } from '@/data/product-images';
import { ProductMediaUpload } from '@/components/product-media-upload';
import { NativeButton } from '@/components/ui/upload';
import { toast } from '@/components/ui/toast';
import { CategoryImage } from '@/components/shared/category-image';

type Props = {
  maxImages?: number;
  categoryImage?: boolean;
  imageLimitMessage?: string;
  existingImages: string[];
  onExistingImagesChange: (images: string[]) => void;
  onFilesChange: (files: File[]) => void;
  onPendingChange: (pending: boolean) => void;
  disabled?: boolean;
};

export function ProductImageUpload({
  existingImages,
  onExistingImagesChange,
  onFilesChange,
  onPendingChange,
  disabled = false,
  maxImages = maxProductImages,
  categoryImage = false,
  imageLimitMessage,
}: Props) {
  const t = useTranslations('admin.product');
  const adapter = useMemo(() => localAdapter(), []);
  const remaining = Math.max(0, maxImages - existingImages.length);
  const uploader = useUploader({
    adapter,
    autoUpload: false,
    accept: productImageTypes.join(','),
    maxFiles: remaining,
    maxSize: maxProductImageBytes,
    onReject: (image) => {
      const issue = image.issues[0]?.code;
      const description = issue === 'file-too-large' ? t('imageTooLarge')
        : issue === 'too-many-files' ? imageLimitMessage ?? t('imageLimit')
        : t('imageInvalidType');
      toast.add({ type: 'error', title: image.name, description });
    },
    onError: (image) => toast.add({ type: 'error', title: image.name, description: t('media.uploadFailed') }),
  });
  const handleChange = useCallback(
    (images: UploadItem<LocalUploadResult>[]) => {
      onFilesChange(
        images
          .filter(
            (image) =>
              !['rejected', 'error', 'cancelled', 'validating'].includes(
                image.status,
              ),
          )
          .map((image) => image.file),
      );
      onPendingChange(images.some((image) => image.status === 'validating'));
    },
    [onFilesChange, onPendingChange],
  );
  const PreviewImage = categoryImage ? CategoryImage : Image;

  return (
    <div inert={disabled} className="space-y-3">
      {existingImages.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {existingImages.map((src) => (
            <li
              key={src}
              className="relative aspect-square overflow-hidden rounded-lg border bg-muted"
            >
              <PreviewImage
                unoptimized
                fill
                src={src}
                alt=""
                className="object-cover"
              />
              <NativeButton
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={t('removeImage')}
                className="absolute end-1.5 top-1.5 rounded-md bg-background/90"
                onClick={() =>
                  onExistingImagesChange(
                    existingImages.filter((image) => image !== src),
                  )
                }
              >
                <XIcon />
              </NativeButton>
            </li>
          ))}
        </ul>
      )}
      <ProductMediaUpload
        uploader={uploader}
        maxFiles={remaining}
        maxSize={maxProductImageBytes}
        onChange={handleChange}
      />
    </div>
  );
}
