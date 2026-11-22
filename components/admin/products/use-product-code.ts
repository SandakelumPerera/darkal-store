'use client';

import { useEffect, useRef, useState } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { toast } from '@/components/ui/toast';
import { requestProductCode } from './product-api';
import type { ProductFormState } from './product-form-schema';

export function useProductCode({ control, setValue }: UseFormReturn<ProductFormState>, productId?: string) {
  const t = useTranslations('admin.product');
  const categorySlug = useWatch({ control, name: 'categorySlug' });
  const sku = useWatch({ control, name: 'sku' });
  const [pendingCategory, setPendingCategory] = useState<string | null>(null);
  const [codeChangeApproved, setCodeChangeApproved] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function generateCode(slug: string, confirmed: boolean) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setGeneratingCode(true);
    try {
      const { sku } = await requestProductCode(slug, productId, t('codeGenerationFailed'), controller.signal);
      if (controller.signal.aborted) return;
      if (!sku) throw new Error(t('codeGenerationFailed'));
      setValue('categorySlug', slug, { shouldDirty: true, shouldValidate: true });
      setValue('sku', sku, { shouldDirty: true, shouldValidate: true });
      setValue('skuChangeConfirmed', confirmed);
    } catch (error) {
      if (!controller.signal.aborted) toast.add({
        type: 'error',
        title: t('codeGenerationFailed'),
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setGeneratingCode(false);
      }
    }
  }

  function regenerateCode() {
    if (!pendingCategory || generatingCode) return;
    setCodeChangeApproved(true);
    setPendingCategory(null);
    void generateCode(pendingCategory, true);
  }

  function updateCategory(nextSlug: string) {
    if (nextSlug === categorySlug) return;
    if (productId) {
      if (!nextSlug || generatingCode) return;
      if (codeChangeApproved) void generateCode(nextSlug, true);
      else setPendingCategory(nextSlug);
      return;
    }
    setValue('categorySlug', nextSlug, { shouldDirty: true, shouldValidate: true });
    setValue('sku', '', { shouldDirty: true });
    setValue('skuChangeConfirmed', false);
    if (nextSlug) void generateCode(nextSlug, false);
    else {
      request.current?.abort();
      request.current = null;
      setGeneratingCode(false);
    }
  }

  function retryCode() {
    if (categorySlug && !sku && !generatingCode) void generateCode(categorySlug, false);
  }

  return { retryCode, categorySlug, sku, pendingCategory, setPendingCategory, generatingCode, regenerateCode, updateCategory };
}
