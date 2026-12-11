'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { AdminRequestError } from '../admin-api';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/utils/i18n/routing';
import { useAdminProducts } from './admin-products-provider';
import { saveProduct } from './product-api';
import { createProductFormData } from './product-form-data';
import type { ProductFormState } from './product-form-schema';
import { catalogCreateAttempt, type CatalogCreateAttempt } from '../prepare-catalog-upload';

export function useProductSubmission(id?: string) {
  const t = useTranslations('admin.product');
  const discount = useTranslations('admin.discount');
  const router = useRouter();
  const { updateProducts } = useAdminProducts();
  const attempt = useRef<CatalogCreateAttempt | null>(null);

  return async (values: ProductFormState) => {
    try {
      const data = createProductFormData(values, (key) =>
        key === 'invalidExpiry' || key === 'invalidPercentage' ? discount(key) : t(key),
      );
      if (!id) attempt.current = catalogCreateAttempt(attempt.current, String(data.get('product')), values.image ? [values.image] : []);
      const { product } = await saveProduct(data, id, attempt.current?.key);
      if (!product) throw new Error(t('saveFailed'));
      if (!id) attempt.current = null;
      updateProducts((current) => id
        ? current.map((item) => item._id === id ? product : item)
        : [product, ...current.filter((item) => item._id !== product._id)]);
      toast.add({ type: 'success', title: t('saveSuccess') });
      router.replace('/admin/products');
      return true;
    } catch (caught) {
      toast.add({
        type: 'error',
        title: id ? t('updateFailed') : t('addFailed'),
        description: caught instanceof AdminRequestError && caught.code && t.has(caught.code) ? t(caught.code) : t('saveFailed'),
      });
      return false;
    }
  };
}
