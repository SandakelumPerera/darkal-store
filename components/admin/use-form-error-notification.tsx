'use client';

import { useTranslations } from 'next-intl';
import { toast } from '@/components/ui/toast';
import { getFormErrorMessages } from '@/utils/form-errors';

export function useFormErrorNotification(namespace: 'product' | 'offers' | 'discount.codes' | 'delivery') {
  const t = useTranslations('admin');

  return (errors: unknown) => {
    const messages = [...new Set(getFormErrorMessages(errors).map((key) => {
      const path = key.includes('.') ? key : `${namespace}.${key}`;
      return t.has(path) ? t(path) : t('common.invalidField');
    }))];
    toast.add({
      id: `admin-${namespace}-form-errors`,
      type: 'error',
      title: t('common.formError'),
      description: messages.length > 1 ? (
        <ul className="max-h-60 list-disc space-y-1 overflow-y-auto ps-4">
          {messages.map((message) => <li key={message}>{message}</li>)}
        </ul>
      ) : messages[0] ?? t('common.invalidField'),
    });
  };
}
