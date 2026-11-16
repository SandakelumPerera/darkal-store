'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Package, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import type { Locale, Product } from './admin-types';

type Props = {
  products: Product[];
  locale: Locale;
  loading: boolean;
  money: Intl.NumberFormat;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onAvailabilityChange: (product: Product, availability: boolean) => void;
};

const PAGE_SIZE = 10;
const optionColors = [
  'bg-blue-500/10 text-blue-700 dark:text-blue-300',
  'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  'bg-teal-500/10 text-teal-700 dark:text-teal-300',
];

export function ProductDashboard({ products, locale, loading, money, onEdit, onDelete, onAvailabilityChange }: Props) {
  const t = useTranslations('admin');
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleProducts = products.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  if (loading && products.length === 0) {
    return <p className="py-20 text-center text-muted-foreground">{t('loading')}</p>;
  }

  if (products.length === 0) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed py-20 text-center">
        <Package className="mb-3 size-10 text-muted-foreground" />
        <h2 className="font-semibold">{t('emptyTitle')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('emptyDescription')}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-muted-foreground">
            <tr>
              {['product', 'category', 'options', 'status'].map((key) => (
                <th key={key} className="px-4 py-3 text-start font-medium">{t(key)}</th>
              ))}
              <th className="px-4 py-3 text-end font-medium">{t('actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visibleProducts.map((product) => (
              <tr key={product._id} className="hover:bg-muted/30">
                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    {product.product_image_urls[0] ? (
                      <Image unoptimized width={44} height={44} src={product.product_image_urls[0]} alt="" className="size-11 rounded-md border object-cover" />
                    ) : (
                      <div className="grid size-11 place-items-center rounded-md bg-muted"><Package className="size-5" /></div>
                    )}
                    <div>
                      <p className="font-medium">{product.name?.[locale] ?? product.description[locale]}</p>
                      <p className="text-xs text-muted-foreground">{product.sku}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4">{product.category[locale]}</td>
                <td className="px-4 py-4">
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(product.available_options).map(([quantity, price], index) => (
                      <span key={quantity} className={`rounded-full px-2 py-1 text-xs font-medium ${optionColors[index % optionColors.length]}`}>
                        {quantity}: {money.format(price / 1000)}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-4">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={product.availability}
                      aria-label={t('toggleAvailability', { sku: product.sku })}
                      disabled={loading}
                      onClick={() => onAvailabilityChange(product, !product.availability)}
                      className={`relative h-6 w-11 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${product.availability ? 'bg-emerald-600' : 'bg-muted-foreground/40'}`}
                    >
                      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform ${product.availability ? 'start-[22px]' : 'start-0.5'}`} />
                    </button>
                    <span className="text-xs font-medium">{product.availability ? t('on') : t('off')}</span>
                  </div>
                </td>
                <td className="px-4 py-4">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" aria-label={t('edit', { sku: product.sku })} onClick={() => onEdit(product)}><Pencil /><span className="hidden sm:inline">{t('editAction')}</span></Button>
                    <Button variant="ghost" size="sm" aria-label={t('delete', { sku: product.sku })} onClick={() => onDelete(product)}><Trash2 className="text-destructive" /><span className="hidden text-destructive sm:inline">{t('deleteAction')}</span></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <div className="border-t px-4 py-3">
          <Pagination>
            <PaginationContent>
              <PaginationItem><PaginationPrevious href="#" text={t('previous')} aria-disabled={currentPage === 1} className={currentPage === 1 ? 'pointer-events-none opacity-50' : ''} onClick={(event) => { event.preventDefault(); setPage(Math.max(1, currentPage - 1)); }} /></PaginationItem>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((pageNumber) => (
                <PaginationItem key={pageNumber}><PaginationLink href="#" isActive={pageNumber === currentPage} onClick={(event) => { event.preventDefault(); setPage(pageNumber); }}>{pageNumber}</PaginationLink></PaginationItem>
              ))}
              <PaginationItem><PaginationNext href="#" text={t('next')} aria-disabled={currentPage === pageCount} className={currentPage === pageCount ? 'pointer-events-none opacity-50' : ''} onClick={(event) => { event.preventDefault(); setPage(Math.min(pageCount, currentPage + 1)); }} /></PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </div>
  );
}
