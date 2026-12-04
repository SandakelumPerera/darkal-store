import { getTranslations } from 'next-intl/server';
import { Link } from '@/utils/i18n/routing';
import { getSiteConfig } from '@/config/site';
import { legalLastUpdated, privacyRights, privacySections, termsSections } from '@/data/legal-content';
import { LegalContact } from './legal-contact';

export async function LegalPage({ locale, kind }: { locale: string; kind: 'terms' | 'privacy' }) {
  const t = await getTranslations({ locale, namespace: 'Legal' });
  const { name: storeName, contact } = getSiteConfig();
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-JO' : 'en-GB', {
    dateStyle: 'long', timeZone: 'UTC',
  }).format(new Date(`${legalLastUpdated}T00:00:00Z`));
  const sections = kind === 'terms' ? termsSections : privacySections;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12 sm:py-16">
      <header className="space-y-3 border-b pb-8">
        <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">{t(`${kind}Title`)}</h1>
        <p className="text-base leading-7 text-muted-foreground">{t(`${kind}Description`, { storeName })}</p>
        <p className="text-sm text-muted-foreground"><time dateTime={legalLastUpdated}>{t('lastUpdated', { date })}</time></p>
      </header>

      <div className="space-y-9 py-10">
        {sections.map((section) => (
          <section key={section} className="space-y-3">
            <h2 className="text-xl font-semibold leading-snug">{t(`${section}Title`)}</h2>
            <p className="text-base leading-8 text-muted-foreground">{t(`${section}Body`, { storeName })}</p>
            {section === 'privacyRights' && <ul className="list-disc space-y-2 ps-6 text-base leading-7 text-muted-foreground">
              {privacyRights.map((right) => <li key={right}>{t(right)}</li>)}
            </ul>}
            {section === 'termsPrivacy' && <Link href="/privacy" className="inline-block text-sm font-medium text-brand-readable underline underline-offset-4">{t('termsPrivacyLink')}</Link>}
          </section>
        ))}
        <LegalContact contact={contact} title={t(`${kind}ContactTitle`)}
          description={t(`${kind}ContactBody`)} linkLabel={t('contactButton')} />
      </div>
    </main>
  );
}
