'use client';

import { useRef, type FormEventHandler } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import type { DeliverySettingsValues } from '@/data/delivery';
import { toast } from '@/components/ui/toast';
import { useFormErrorNotification } from '../use-form-error-notification';
import { settingsDefaults, settingsFormSchema } from './delivery-form-schema';
import { deliveryRequestCode, saveSettings } from './delivery-api';

export function useSettingsForm(entry: DeliverySettingsValues) {
  const t = useTranslations('admin.delivery');
  const notify = useFormErrorNotification('delivery');
  const lock = useRef(false);
  const form = useForm({ defaultValues: settingsDefaults(entry), resolver: zodResolver(settingsFormSchema) });

  const submit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    try {
      await form.handleSubmit(async (values) => {
        try {
          await saveSettings(values);
          form.reset(settingsDefaults(values));
          toast.add({ type: 'success', title: t('saved') });
        } catch (error) {
          const code = deliveryRequestCode(error);
          form.setError('root.server', { message: code });
          notify({ message: t.has(code) ? code : 'saveFailed' });
        }
      }, notify)(event);
    } finally { lock.current = false; }
  };
  return { form, submit };
}
