'use client';

import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from '@/components/ui/toast';
import { adminRequest } from './admin-api';
import type { ProductFormState } from './admin-types';

export function useProductCode(
  categorySlug: string,
  setForm: Dispatch<SetStateAction<ProductFormState>>,
  editing: boolean,
  productId?: string,
) {
  const t = useTranslations('admin');
  const [pendingCategory, setPendingCategory] = useState<string | null>(null);
  const [codeChangeApproved, setCodeChangeApproved] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);

  const generateCode = useCallback(async (categorySlug: string, confirmed: boolean, signal?: AbortSignal) => {
    try {
      const query = new URLSearchParams({ categorySlug });
      if (productId) query.set('productId', productId);
      const body = await adminRequest(`/api/admin/products?${query}`, { cache: 'no-store', signal }, t('codeGenerationFailed'));
      if (!body.sku) throw new Error(body.error ?? t('codeGenerationFailed'));
      const sku = body.sku;
      setForm((current) => confirmed || current.categorySlug === categorySlug ? { ...current, categorySlug, sku, skuChangeConfirmed: confirmed } : current);
      return true;
    } catch (error) {
      if (signal?.aborted) return false;
      toast.add({ type: 'error', title: t('codeGenerationFailed'), description: error instanceof Error ? error.message : undefined });
      return false;
    }
  }, [setForm, t, productId]);

  useEffect(() => {
    if (editing || !categorySlug) return;
    const controller = new AbortController();
    void generateCode(categorySlug, false, controller.signal);
    return () => controller.abort();
  }, [editing, categorySlug, generateCode]);

  async function changeCategoryWithCode(categorySlug: string) {
    setGeneratingCode(true);
    await generateCode(categorySlug, true);
    setGeneratingCode(false);
  }

  async function regenerateCode() {
    if (!pendingCategory) return;
    setCodeChangeApproved(true);
    setPendingCategory(null);
    await changeCategoryWithCode(pendingCategory);
  }

  function updateCategory(nextSlug: string) {
    if (nextSlug === categorySlug) return;
    if (editing) {
      if (!nextSlug) return;
      if (codeChangeApproved) {
        void changeCategoryWithCode(nextSlug);
      } else {
        setPendingCategory(nextSlug);
      }
      return;
    }
    setForm((current) => ({ ...current, categorySlug: nextSlug, sku: '', skuChangeConfirmed: false }));
  }

  return { pendingCategory, setPendingCategory, generatingCode, regenerateCode, updateCategory };
}
