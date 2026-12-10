import type { DragEvent } from 'react';
import { useTranslations } from 'next-intl';
import { UploadItemContext } from '@uploadcn/react';
import type { UploadItem } from '@uploadcn/core';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  StarIcon,
  XIcon,
} from 'lucide-react';
import { cn } from 'cn';
import {
  NativeButton,
  UploadItemMedia,
  UploadItemProgress,
} from '@/components/ui/upload';

type Props = {
  item: UploadItem;
  index: number;
  lastIndex: number;
  dragging: boolean;
  onDragStart: (event: DragEvent<HTMLLIElement>) => void;
  onDragEnd: () => void;
  onDrop: (event: DragEvent<HTMLLIElement>) => void;
  onMove: (index: number) => void;
  onRemove: () => void;
};

export function ProductMediaItem({
  item,
  index,
  lastIndex,
  dragging,
  onDragStart,
  onDragEnd,
  onDrop,
  onMove,
  onRemove,
}: Props) {
  const t = useTranslations('admin.product.media');
  const values = { name: item.name };

  return (
    <UploadItemContext.Provider value={item}>
      <li
        draggable
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes('text/x-uploadcn-id'))
            event.preventDefault();
        }}
        onDrop={onDrop}
        data-dragging={dragging || undefined}
        className={cn(
          'group/media relative aspect-square cursor-grab overflow-hidden rounded-lg border bg-muted transition-[opacity,box-shadow] active:cursor-grabbing data-dragging:opacity-40',
          index === 0 && 'col-span-2 row-span-2',
        )}
      >
        <UploadItemMedia variant="cover" />
        {index === 0 && (
          <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-md bg-background/90 px-1.5 py-0.5 text-xs font-medium shadow-sm backdrop-blur-sm">
            <StarIcon className="size-3 fill-current" aria-hidden />{' '}
            {t('cover')}
          </span>
        )}
        <UploadItemProgress className="absolute inset-x-2 bottom-2 w-auto bg-background/60" />
        <div className="absolute end-1.5 top-1.5 flex gap-0.5 rounded-md bg-background/90 opacity-0 shadow-sm backdrop-blur-sm transition-opacity group-focus-within/media:opacity-100 group-hover/media:opacity-100">
          {index > 0 && (
            <>
              <NativeButton
                variant="ghost"
                size="icon-xs"
                aria-label={t('makeCover', values)}
                onClick={() => onMove(0)}
              >
                <StarIcon />
              </NativeButton>
              <NativeButton
                variant="ghost"
                size="icon-xs"
                aria-label={t('moveEarlier', values)}
                onClick={() => onMove(index - 1)}
              >
                <ChevronLeftIcon className="rtl:rotate-180" />
              </NativeButton>
            </>
          )}
          {index < lastIndex && (
            <NativeButton
              variant="ghost"
              size="icon-xs"
              aria-label={t('moveLater', values)}
              onClick={() => onMove(index + 1)}
            >
              <ChevronRightIcon className="rtl:rotate-180" />
            </NativeButton>
          )}
          <NativeButton
            variant="ghost"
            size="icon-xs"
            aria-label={t('removeFile', values)}
            onClick={onRemove}
          >
            <XIcon />
          </NativeButton>
        </div>
      </li>
    </UploadItemContext.Provider>
  );
}
