"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  formatBytes,
  type UploadAdapter,
  type Uploader,
  type UploadItem as UploadItemData,
} from "@uploadcn/core"
import {
  useUploadContext,
  useUploadProgress,
  useUploadSelector,
  type UploadRootProps,
} from "@uploadcn/react"
import { cn } from "cn"
import {
  Upload,
  UploadDropzone,
  UploadDropzoneDescription,
  UploadDropzoneTitle,
  UploadSummary,
} from "@/components/ui/upload"
import { ImagePlusIcon } from "lucide-react"
import { ProductMediaItem } from "@/components/product-media-item"

interface ProductMediaUploadProps<TResult> {
  adapter?: UploadAdapter<TResult>
  /** Use an uploader you created with `useUploader` instead of options. */
  uploader?: Uploader<TResult>
  /** Default 8, what most storefronts allow per product. */
  maxFiles?: number
  /** Default 20 MB. */
  maxSize?: number
  /** Called with the images in display order; the first is the cover. */
  onChange?: (images: UploadItemData<TResult>[]) => void
  className?: string
}

/**
 * Product photos for a storefront: the first image is the cover. Reorder
 * by dragging or with the arrow buttons, and promote any image to cover.
 */
function ProductMediaUpload<TResult = unknown>({
  adapter,
  uploader,
  maxFiles = 8,
  maxSize = 20 * 1000 * 1000,
  onChange,
  className,
}: ProductMediaUploadProps<TResult>) {
  return (
    <Upload
      {...((uploader
        ? { uploader }
        : {
            adapter,
            accept: "image/*",
            maxFiles,
            maxSize,
          }) as UploadRootProps<TResult>)}
      className={className}
    >
      <MediaGrid
        maxFiles={maxFiles}
        onChange={onChange as (images: UploadItemData[]) => void}
      />
    </Upload>
  )
}

function useOrderedItems() {
  const { uploader } = useUploadContext()
  const items = useUploadSelector(uploader, (state) =>
    state.items.filter(
      (item) => item.status !== "rejected" && item.status !== "cancelled"
    )
  )
  const [order, setOrder] = React.useState<string[]>([])
  const rank = (id: string) => {
    const index = order.indexOf(id)
    return index === -1 ? Number.MAX_SAFE_INTEGER : index
  }
  const ordered = [...items].sort(
    (a, b) => rank(a.id) - rank(b.id) || a.createdAt - b.createdAt
  )
  const move = (id: string, to: number) => {
    const ids = ordered.map((item) => item.id).filter((entry) => entry !== id)
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id)
    setOrder(ids)
  }
  return { ordered, move }
}

function MediaGrid({
  maxFiles,
  onChange,
}: {
  maxFiles: number
  onChange?: (images: UploadItemData[]) => void
}) {
  const { uploader } = useUploadContext()
  const t = useTranslations("admin.product.media")
  const product = useTranslations("admin.product")
  const summary = useUploadProgress(uploader)
  const { ordered, move } = useOrderedItems()
  const [dragging, setDragging] = React.useState<string | null>(null)

  const key = ordered.map((item) => `${item.id}:${item.status}`).join()
  const onChangeRef = React.useRef(onChange)
  React.useEffect(() => {
    onChangeRef.current = onChange
  })
  React.useEffect(() => {
    onChangeRef.current?.(ordered)
    // `key` captures order and status changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-base leading-normal font-medium">{t("title")}</h3>
          <p className="text-xs text-muted-foreground">
            {t("coverHint")}
          </p>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {ordered.length}/{maxFiles}
        </span>
      </div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {ordered.map((item, index) => (
          <ProductMediaItem
            key={item.id}
            item={item}
            index={index}
            lastIndex={ordered.length - 1}
            dragging={dragging === item.id}
            onDragStart={(event) => {
              setDragging(item.id)
              event.dataTransfer.effectAllowed = "move"
              event.dataTransfer.setData("text/x-uploadcn-id", item.id)
            }}
            onDragEnd={() => setDragging(null)}
            onDrop={(event) => {
              if (!dragging) return
              event.preventDefault()
              event.stopPropagation()
              move(dragging, index)
              setDragging(null)
            }}
            onMove={(position) => move(item.id, position)}
            onRemove={() => uploader.remove(item.id)}
          />
        ))}
        {ordered.length < maxFiles ? (
          <li
            className={cn(
              "aspect-square",
              ordered.length === 0 && "col-span-3 aspect-auto sm:col-span-4"
            )}
          >
            <UploadDropzone
              size="sm"
              className={cn("h-full", ordered.length === 0 && "py-12")}
            >
              <ImagePlusIcon className="size-5 text-muted-foreground" />
              <UploadDropzoneTitle className="text-xs">
                {ordered.length === 0 ? product("chooseImages") : t("addMore")}
              </UploadDropzoneTitle>
              {ordered.length === 0 ? (
                <UploadDropzoneDescription className="text-xs">
                  {t("squareHint", { count: maxFiles })}
                </UploadDropzoneDescription>
              ) : null}
            </UploadDropzone>
          </li>
        ) : null}
      </ul>
      <div className="flex min-h-4 justify-between gap-2">
        {summary.total > 0 && <UploadSummary>{t("fileCount", { count: summary.total })} · {formatBytes(summary.size)}</UploadSummary>}
      </div>
    </div>
  )
}

export { ProductMediaUpload, type ProductMediaUploadProps }
