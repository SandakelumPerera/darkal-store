import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { hasLocale, NextIntlClientProvider } from 'next-intl';

import { getMessages, setRequestLocale } from 'next-intl/server';

import { ThemeProvider } from 'next-themes';

import { routing } from '@/utils/i18n/routing';

import { Header } from '../../components/shared/header';
import { Footer } from '../../components/shared/footer';

import '../globals.css';
import StoreHeader from '@/components/shared/header2';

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

  const direction = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <NextIntlClientProvider messages={messages}>
      <div lang={locale} dir={direction} className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">{children}</main>

        <Footer />
      </div>
    </NextIntlClientProvider>
  );
}
