'use client';

import { useCallback, useState } from 'react';
import type { AdminProduct } from '@/data/admin-product';
import { createEditProductForm, createEmptyProductForm, createPriceOption } from './product-form-data';
import type { ProductFormState, UpdateOption } from './product-form-types';
import { useProductCode } from './use-product-code';

export function useProductForm(product?: AdminProduct) {
  const [form, setForm] = useState(() => product ? createEditProductForm(product) : createEmptyProductForm());
  const code = useProductCode(form.categorySlug, setForm, Boolean(product), product?._id);

  function update<K extends keyof ProductFormState>(key: K, value: ProductFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const updateOption: UpdateOption = (id, key, value) => {
    setForm((current) => ({
      ...current,
      options: current.options.map((option) => option.id === id ? { ...option, [key]: value } : option),
    }));
  };

  function addOption() {
    const option = createPriceOption();
    setForm((current) => ({ ...current, options: [...current.options, option] }));
  }

  function removeOption(id: number) {
    setForm((current) => ({ ...current, options: current.options.filter((option) => option.id !== id) }));
  }

  const updateImages = useCallback(
    (images: File[]) => setForm((current) => ({ ...current, images })),
    [],
  );
  const updateExistingImages = useCallback(
    (existingImages: string[]) => setForm((current) => ({ ...current, existingImages })),
    [],
  );

  return { form, update, code, updateOption, addOption, removeOption, updateImages, updateExistingImages };
}
