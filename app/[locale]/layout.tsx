import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { hasLocale, NextIntlClientProvider } from 'next-intl';

import { getMessages, setRequestLocale } from 'next-intl/server';

import { DirectionProvider } from '@base-ui/react/direction-provider';

import { routing } from '@/utils/i18n/routing';

import { LoadingProvider } from '@/components/shared/loading-provider';
import { SiteShell } from '@/components/shared/site-shell';
import { getContactDetails } from '@/data/contact';

import '../globals.css';

export const metadata: Metadata = {
  title: 'ATELIER | Timeless Design',
  description: 'Discover timeless products and elegant design.',
};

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
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = await getMessages();
  const { whatsapp } = await getContactDetails();

  const direction = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <NextIntlClientProvider messages={messages}>
      <DirectionProvider direction={direction}>
        <LoadingProvider>
          <div lang={locale} dir={direction}>
            <SiteShell whatsappNumber={whatsapp}>{children}</SiteShell>
          </div>
        </LoadingProvider>
      </DirectionProvider>
    </NextIntlClientProvider>
  );
}
