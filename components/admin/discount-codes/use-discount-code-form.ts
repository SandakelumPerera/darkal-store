'use client';

import { useRef, useState, type FormEventHandler } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { toast } from '@/components/ui/toast';
import type { AdminDiscountCode } from '@/data/discount-code';
import { useRouter } from '@/utils/i18n/routing';
import { useFormErrorNotification } from '../use-form-error-notification';
import { discountCodesPath, discountRequestCode, saveDiscountCode } from './discount-code-api';
import { discountCodeDefaults, discountCodeFormSchema } from './discount-code-form-schema';

export function useDiscountCodeForm(entry?: AdminDiscountCode) {
  const t = useTranslations('admin.discount.codes');
  const notifyFormErrors = useFormErrorNotification('discount.codes');
  const router = useRouter();
  const [defaultValues] = useState(() => discountCodeDefaults(entry));
  const lock = useRef(false);
  const form = useForm({ defaultValues, resolver: zodResolver(discountCodeFormSchema(entry)) });

  const submit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    try {
      await form.handleSubmit(async (values) => {
        try {
          const defaultExpirySelected = !entry && form.getValues('expiresAt') === defaultValues.expiresAt;
          await saveDiscountCode(defaultExpirySelected ? { ...values, expiresAt: undefined } : values, entry?._id);
          if (!entry) {
            form.reset(discountCodeDefaults());
          }
          toast.add({ type: 'success', title: t('saved') });
          router.replace(discountCodesPath);
        } catch (error) {
          const code = discountRequestCode(error, 'saveFailed');
          if (code === 'duplicateCode') form.setError('code', { type: 'server', message: code }, { shouldFocus: true });
          else form.setError('root.server', { type: 'server', message: code });
          notifyFormErrors({ message: t.has(code) ? code : 'saveFailed' });
        }
      }, notifyFormErrors)(event);
    } finally {
      lock.current = false;
    }
  };

  return { form, submit, submitting: form.formState.isSubmitting };
}
