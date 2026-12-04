import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getSiteConfig } from '@/config/site';
import { LegalPage } from '@/components/legal/legal-page';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Legal' });
  const storeName = getSiteConfig().name;
  return { title: `${t('privacyTitle')} | ${storeName}`, description: t('privacyDescription', { storeName }) };
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalPage locale={locale} kind="privacy" />;
}
