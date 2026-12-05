import 'server-only';

import type { Metadata } from 'next';
import { cacheLife } from 'next/cache';
import { createTranslator, hasLocale } from 'next-intl';
import { getSiteConfig } from '@/config/site';
import en from '@/messages/en.json';
import ar from '@/messages/ar.json';
import { routing } from '@/utils/i18n/routing';

type MetadataPage = 'store' | 'about' | 'terms' | 'privacy' | 'contact' | 'checkout' | 'offers' | 'order' | 'admin';
export type LocaleMetadataProps = { params: Promise<{ locale: string }> };

// Only bundled content and deployment configuration belong in this cache.
// Never load a session, customer, order, or live catalog record here.
export async function getPageMetadata(
  params: LocaleMetadataProps['params'],
  page: MetadataPage,
): Promise<Metadata> {
  'use cache';
  cacheLife('max');
  const { locale: requestedLocale } = await params;
  const locale = hasLocale(routing.locales, requestedLocale) ? requestedLocale : routing.defaultLocale;
  const t = createTranslator({ locale, messages: locale === 'ar' ? ar : en });
  const storeName = getSiteConfig().name;
  const branded = (title: string) => `${title} | ${storeName}`;

  switch (page) {
    case 'store':
      return { title: storeName, description: t('Metadata.storeDescription', { storeName }) };
    case 'about':
      return { title: branded(t('About.title')), description: t('About.description', { storeName }) };
    case 'terms':
      return { title: branded(t('Legal.termsTitle')), description: t('Legal.termsDescription', { storeName }) };
    case 'privacy':
      return { title: branded(t('Legal.privacyTitle')), description: t('Legal.privacyDescription', { storeName }) };
    case 'contact':
      return { title: branded(t('Contact.title')), description: t('Contact.description') };
    case 'checkout':
      return { title: branded(t('Checkout.title')), description: t('Checkout.description'), robots: { index: false, follow: false } };
    case 'offers':
      return { title: t('Promotions.title'), description: t('Promotions.intro') };
    case 'order':
      return { title: branded(t('Metadata.orderTitle')), robots: { index: false, follow: false } };
    case 'admin':
      return { title: t('Metadata.adminTitle'), robots: { index: false, follow: false } };
  }
}
