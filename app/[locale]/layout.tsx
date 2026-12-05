import { getPageMetadata, type LocaleMetadataProps } from '@/lib/page-metadata';
import { notFound } from 'next/navigation';

import { hasLocale, NextIntlClientProvider } from 'next-intl';

import {
  getMessages,
  setRequestLocale,
} from 'next-intl/server';

import { DirectionProvider } from '@base-ui/react/direction-provider';

import { routing } from '@/utils/i18n/routing';

import { SiteShell } from '@/components/shared/site-shell';
import { getSiteConfig } from '@/config/site';

import '../globals.css';

export function generateMetadata({ params }: LocaleMetadataProps) {
  return getPageMetadata(params, 'store');
}

export const instant = false;

type Props = {
  children: React.ReactNode;
  params: Promise<{
    locale: string;
  }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({
    locale,
  }));
}

export default async function LocaleLayout({ children, params }: Props) {
  'use cache';
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = await getMessages({ locale });
  const { name, contact, social } = getSiteConfig();

  const direction = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <DirectionProvider direction={direction}>
        <div lang={locale} dir={direction}>
          <SiteShell contact={contact} storeName={name} social={social}>
            {children}
          </SiteShell>
        </div>
      </DirectionProvider>
    </NextIntlClientProvider>
  );
}
