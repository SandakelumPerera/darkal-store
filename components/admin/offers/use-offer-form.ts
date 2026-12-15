'use client';

import { useRef, useState, type FormEventHandler } from 'react';
import {
  catalogCreateAttempt,
  type CatalogCreateAttempt,
} from '../prepare-catalog-upload';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { toast } from '@/components/ui/toast';
import type {
  AdminBundleOffer,
  BundlePricingProduct,
} from '@/data/bundle-offer';
import { useRouter } from '@/utils/i18n/routing';
import { useFormErrorNotification } from '../use-form-error-notification';
import { makeOfferFormSchema, offerDefaults } from './offer-form-schema';
import { offerRequestCode, offersPath, saveOffer } from './offer-api';

export function useOfferForm(
  products: ReadonlyMap<string, BundlePricingProduct>,
  offer?: AdminBundleOffer,
) {
  const t = useTranslations('admin.offers');
  const notifyFormErrors = useFormErrorNotification('offers');
  const router = useRouter();
  const [defaultValues] = useState(() => offerDefaults(offer));
  const lock = useRef(false);
  const attempt = useRef<CatalogCreateAttempt | null>(null);
  const form = useForm({
    defaultValues,
    resolver: zodResolver(makeOfferFormSchema(products, offer)),
  });

  const submit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    try {
      await form.handleSubmit(async ({ values, image }) => {
        try {
          if (!products)
            attempt.current = catalogCreateAttempt(
              attempt.current,
              JSON.stringify(values),
              image ? [image] : [],
            );
          await saveOffer(values, image, offer?._id, attempt.current?.key);
          if (!offer) {
            attempt.current = null;
            form.reset(offerDefaults());
          }
          toast.add({ type: 'success', title: t('saved') });
          router.replace(offersPath);
        } catch (error) {
          const code = offerRequestCode(error, 'saveFailed');
          form.setError('root.server', { type: 'server', message: code });
          notifyFormErrors({ message: t.has(code) ? code : 'saveFailed' });
        }
      }, notifyFormErrors)(event);
    } finally {
      lock.current = false;
    }
  };

  return { form, submit, submitting: form.formState.isSubmitting };
}
