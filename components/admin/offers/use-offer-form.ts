'use client';

import { useRef, useState, type FormEventHandler } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { toast } from '@/components/ui/toast';
import type { AdminBundleOffer, BundlePricingProduct } from '@/data/bundle-offer';
import { useRouter } from '@/utils/i18n/routing';
import { makeOfferFormSchema, offerDefaults } from './offer-form-schema';
import { offerRequestCode, offersPath, saveOffer } from './offer-api';

export function useOfferForm(products: ReadonlyMap<string, BundlePricingProduct>, offer?: AdminBundleOffer) {
  const t = useTranslations('admin.offers');
  const router = useRouter();
  const [defaultValues] = useState(() => offerDefaults(offer));
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);
  const form = useForm({ defaultValues, resolver: zodResolver(makeOfferFormSchema(products, offer)) });

  const submit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    let completed = false;
    try {
      await form.handleSubmit(async ({ values, image }) => {
        try {
          await saveOffer(values, image, offer?._id);
          completed = true;
          setSaved(true);
          toast.add({ type: 'success', title: t('saved') });
          router.replace(offersPath);
        } catch (error) {
          form.setError('root.server', { type: 'server', message: offerRequestCode(error, 'saveFailed') });
        }
      })(event);
    } finally {
      if (!completed) lock.current = false;
    }
  };

  return { form, submit, submitting: form.formState.isSubmitting || saved };
}
