'use client';

import { useRef, useState, type FormEventHandler } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { AdminProduct } from '@/data/admin-product';
import { useFormErrorNotification } from '../use-form-error-notification';
import { createEditProductForm, createEmptyProductForm } from './product-form-data';
import { productFormSchema, type ProductFormState } from './product-form-schema';

export function useProductForm(
  product: AdminProduct | undefined,
  save: (values: ProductFormState) => Promise<boolean>,
) {
  const notifyFormErrors = useFormErrorNotification('product');
  const [defaultValues] = useState(() => product ? createEditProductForm(product) : createEmptyProductForm());
  const form = useForm({
    defaultValues,
    resolver: zodResolver(productFormSchema),
  });
  const submitLock = useRef(false);

  const submit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (submitLock.current) return;
    submitLock.current = true;
    try {
      await form.handleSubmit(async (values) => {
        const saved = await save(values);
        if (saved && !product) {
          form.reset(createEmptyProductForm());
        }
      }, notifyFormErrors)(event);
    } finally {
      // Editors may be preserved across navigation, so success must also unlock.
      submitLock.current = false;
    }
  };

  return { form, submit, submitting: form.formState.isSubmitting };
}
