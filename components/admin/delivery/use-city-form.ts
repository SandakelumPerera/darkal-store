'use client';

import { useRef, type FormEventHandler } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import type { AdminDeliveryCity } from '@/data/delivery';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/utils/i18n/routing';
import { useFormErrorNotification } from '../use-form-error-notification';
import { cityDefaults, cityFormSchema } from './delivery-form-schema';
import { deliveryPath, deliveryRequestCode, saveCity } from './delivery-api';

export function useCityForm(entry?: AdminDeliveryCity) {
  const t = useTranslations('admin.delivery');
  const router = useRouter();
  const notify = useFormErrorNotification('delivery');
  const lock = useRef(false);
  const form = useForm({ defaultValues: cityDefaults(entry), resolver: zodResolver(cityFormSchema) });

  const submit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    try {
      await form.handleSubmit(async (values) => {
        try {
          await saveCity(values, entry?._id);
          if (!entry) form.reset(cityDefaults());
          toast.add({ type: 'success', title: t('saved') });
          router.replace(deliveryPath);
        } catch (error) {
          const code = deliveryRequestCode(error);
          form.setError(code === 'duplicateIdentifier' ? 'identifier' : 'root.server', { message: code });
          notify({ message: t.has(code) ? code : 'saveFailed' });
        }
      }, notify)(event);
    } finally { lock.current = false; }
  };
  return { form, submit };
}
