import { getPageMetadata } from '@/lib/page-metadata';
import { setRequestLocale } from 'next-intl/server';
import { LegalPage } from '@/components/legal/legal-page';

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata({ params }: Props) {
  return getPageMetadata(params, 'privacy');
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalPage locale={locale} kind="privacy" />;
}
