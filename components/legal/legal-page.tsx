import {
  AlertTriangle,
  Cookie,
  CreditCard,
  Database,
  Globe,
  Info,
  Leaf,
  MapPin,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { getSiteConfig } from '@/config/site';
import {
  legalLastUpdated,
  privacyAutoItems,
  privacyCookieItems,
  privacyProvidedItems,
  privacyRightItems,
  privacyShareItems,
  privacyUseItems,
  termsCustomerServicePhones,
  termsExchangeConditions,
  termsExchangeExclusions,
  termsHighlights,
  termsIntlDamagedItems,
  termsIntlNonReturnableItems,
  termsIntlSimpleSections,
  termsIntroParagraphs,
  termsReturnConditions,
  termsReturnExclusions,
} from '@/data/legal-content';
import { LegalContact } from './legal-contact';

const highlightIcons = {
  termsHighlightReturns: RotateCcw,
  termsHighlightExchanges: RefreshCw,
  termsHighlightQuality: Leaf,
} as const;

export async function LegalPage({
  locale,
  kind,
}: {
  locale: string;
  kind: 'terms' | 'privacy';
}) {
  const t = await getTranslations({ locale, namespace: 'Legal' });
  const { name: storeName, contact } = getSiteConfig();
  const localeKey = locale === 'ar' ? 'ar' : 'en';
  const contactEmails = contact.emails.length > 0 ? contact.emails : contact.email ? [contact.email] : [];
  const contactAddress = contact.address[localeKey] || t('privacyContactLocation');
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-JO' : 'en-GB', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${legalLastUpdated}T00:00:00Z`));

  return (
    <div className="bg-muted/30 dark:bg-background">
      <header className="bg-brand px-6 py-12 text-center text-white sm:py-16">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            {t(`${kind}Title`)}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/90 sm:text-base">
            {t(`${kind}Description`, { storeName })}
          </p>
          <p className="mt-3 text-xs text-white/75">
            <time dateTime={legalLastUpdated}>{t('lastUpdated', { date })}</time>
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
        {kind === 'terms' ? (
          <>
            {/* Intro Card */}
            <section className="rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="space-y-3 text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
                {termsIntroParagraphs.slice(0, 3).map((key) => (
                  <p key={key}>{t(key)}</p>
                ))}
              </div>
              <div className="mt-5 border-t pt-5">
                <p className="text-base font-semibold text-foreground">
                  {t('termsIntro4')}
                </p>
                <p className="mt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                  {t('termsIntro5')}
                </p>
              </div>
            </section>

            {/* 3 Highlights */}
            <section className="grid gap-4 sm:grid-cols-3">
              {termsHighlights.map((key) => {
                const Icon = highlightIcons[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl border bg-card p-6 shadow-xs"
                  >
                    <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand dark:bg-brand/25 dark:text-brand-readable">
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <h2 className="text-base font-semibold">
                      {t(`${key}Title`)}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {t(`${key}Body`)}
                    </p>
                  </div>
                );
              })}
            </section>

            {/* Product Return Policy */}
            <section className="space-y-5 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <RotateCcw className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('termsReturnTitle')}
                  </h2>
                  <p className="mt-1.5 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsReturnIntro')}
                  </p>
                </div>
              </div>

              <ul className="list-disc space-y-2.5 ps-5 text-sm leading-7 text-foreground/90 marker:text-brand sm:text-base">
                {termsReturnConditions.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>

              <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 p-5 dark:border-amber-900/50 dark:bg-amber-950/25">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                    {t('termsReturnExclusionsTitle')}
                  </h3>
                </div>
                <ul className="mt-3 list-disc space-y-1.5 ps-6 text-sm leading-6 text-amber-950/85 dark:text-amber-100/85">
                  {termsReturnExclusions.map((key) => (
                    <li key={key}>{t(key)}</li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Product Exchange Policy */}
            <section className="space-y-5 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <RefreshCw className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('termsExchangeTitle')}
                  </h2>
                  <p className="mt-1.5 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsExchangeIntro')}
                  </p>
                </div>
              </div>

              <ul className="list-disc space-y-2.5 ps-5 text-sm leading-7 text-foreground/90 marker:text-brand sm:text-base">
                {termsExchangeConditions.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>

              <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 p-5 dark:border-amber-900/50 dark:bg-amber-950/25">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                    {t('termsExchangeExclusionsTitle')}
                  </h3>
                </div>
                <ul className="mt-3 list-disc space-y-1.5 ps-6 text-sm leading-6 text-amber-950/85 dark:text-amber-100/85">
                  {termsExchangeExclusions.map((key) => (
                    <li key={key}>{t(key)}</li>
                  ))}
                </ul>
              </div>
            </section>

            {/* International Orders */}
            <section className="space-y-6 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <Globe className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('termsIntlTitle')}
                  </h2>
                  <p className="mt-1.5 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsIntlIntro')}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-border/70">
                {/* Damaged, Missing or Incorrect Products */}
                <div className="space-y-3 pb-6">
                  <h3 className="text-base font-semibold sm:text-lg">
                    {t('termsIntlDamagedTitle')}
                  </h3>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsIntlDamagedBody1')}
                  </p>
                  <p className="text-sm font-medium text-foreground sm:text-base">
                    {t('termsIntlDamagedListIntro')}
                  </p>
                  <ul className="list-disc space-y-1.5 ps-5 text-sm leading-7 text-muted-foreground marker:text-brand sm:text-base">
                    {termsIntlDamagedItems.map((key) => (
                      <li key={key}>{t(key)}</li>
                    ))}
                  </ul>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsIntlDamagedBody2')}
                  </p>
                </div>

                {/* International Returns and Exchanges */}
                <div className="space-y-3 py-6">
                  <h3 className="text-base font-semibold sm:text-lg">
                    {t('termsIntlReturnsTitle')}
                  </h3>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsIntlReturnsBody1')}
                  </p>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsIntlReturnsBody2')}
                  </p>
                </div>

                {/* Non-Returnable Products */}
                <div className="space-y-3 py-6">
                  <h3 className="text-base font-semibold sm:text-lg">
                    {t('termsIntlNonReturnableTitle')}
                  </h3>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsIntlNonReturnableIntro')}
                  </p>
                  <ul className="list-disc space-y-1.5 ps-5 text-sm leading-7 text-muted-foreground marker:text-brand sm:text-base">
                    {termsIntlNonReturnableItems.map((key) => (
                      <li key={key}>{t(key)}</li>
                    ))}
                  </ul>
                </div>

                {/* Shipping Fees, Customs, Refunds, Cancellation */}
                {termsIntlSimpleSections.map((section) => (
                  <div
                    key={section}
                    className="space-y-2 py-6 last:pb-0"
                  >
                    <h3 className="text-base font-semibold sm:text-lg">
                      {t(`${section}Title`)}
                    </h3>
                    <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                      {t(`${section}Body`)}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Notice */}
            <section className="rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Info className="size-4" aria-hidden="true" />
                </div>
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">
                    {t('termsNoticeTitle')}
                  </h2>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsNoticeBody1')}
                  </p>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('termsNoticeBody2')}
                  </p>
                </div>
              </div>
            </section>

            <LegalContact
              contact={contact}
              title={t('termsContactTitle')}
              description={t('termsContactBody')}
              linkLabel={t('contactButton')}
              phones={termsCustomerServicePhones}
            />
          </>
        ) : (
          <>
            {/* Intro */}
            <section className="rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <p className="text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
                {t('privacyIntro')}
              </p>
            </section>

            {/* 1. Information We Collect */}
            <section className="space-y-5 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <Database className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('privacyCollectTitle')}
                  </h2>
                  <p className="mt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyCollectIntro')}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-border/70">
                <div className="space-y-2.5 pb-5">
                  <h3 className="text-base font-semibold">
                    {t('privacyCollectProvidedTitle')}
                  </h3>
                  <ul className="list-disc space-y-1.5 ps-5 text-sm leading-7 text-muted-foreground marker:text-brand sm:text-base">
                    {privacyProvidedItems.map((key) => (
                      <li key={key}>{t(key)}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5 py-5">
                  <h3 className="text-base font-semibold">
                    {t('privacyCollectAutoTitle')}
                  </h3>
                  <ul className="list-disc space-y-1.5 ps-5 text-sm leading-7 text-muted-foreground marker:text-brand sm:text-base">
                    {privacyAutoItems.map((key) => (
                      <li key={key}>{t(key)}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2 pt-5">
                  <h3 className="text-base font-semibold">
                    {t('privacyCollectPaymentTitle')}
                  </h3>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyCollectPaymentBody')}
                  </p>
                </div>
              </div>
            </section>

            {/* 2. How We Use Your Information */}
            <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <ShieldCheck className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('privacyUseTitle')}
                  </h2>
                  <p className="mt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyUseIntro')}
                  </p>
                </div>
              </div>
              <ul className="list-disc space-y-2 ps-5 text-sm leading-7 text-muted-foreground marker:text-brand sm:text-base">
                {privacyUseItems.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
            </section>

            {/* 3. Payment Methods */}
            <section className="space-y-5 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <CreditCard className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('privacyPaymentTitle')}
                  </h2>
                  <p className="mt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyPaymentIntro')}{' '}
                    <span className="font-medium text-foreground">
                      {t('privacyPaymentMethods')}
                    </span>
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 p-5 dark:border-amber-900/50 dark:bg-amber-950/25">
                <div className="flex items-start gap-2.5">
                  <Info
                    className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                      {t('privacyCryptoTitle')}
                    </h3>
                    <p className="text-sm leading-6 text-amber-950/85 dark:text-amber-100/85">
                      {t('privacyCryptoBody')}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* 4. Delivery - Local and International */}
            <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <Globe className="size-5" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold">
                    {t('privacyDeliveryTitle')}
                  </h2>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyDeliveryBody1')}
                  </p>
                  <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyDeliveryBody2')}
                  </p>
                </div>
              </div>
            </section>

            {/* 5. Sharing Your Information */}
            <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <Share2 className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('privacyShareTitle')}
                  </h2>
                  <p className="mt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyShareIntro')}
                  </p>
                </div>
              </div>
              <ul className="list-disc space-y-2 ps-5 text-sm leading-7 text-muted-foreground marker:text-brand sm:text-base">
                {privacyShareItems.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
            </section>

            {/* 6. Cookies */}
            <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <Cookie className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('privacyCookiesTitle')}
                  </h2>
                  <p className="mt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyCookiesIntro')}
                  </p>
                </div>
              </div>
              <ul className="list-disc space-y-2 ps-5 text-sm leading-7 text-muted-foreground marker:text-brand sm:text-base">
                {privacyCookieItems.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
              <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                {t('privacyCookiesNote')}
              </p>
            </section>

            {/* 7. Data Retention & 8. Data Security */}
            <section className="divide-y divide-border/70 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="space-y-2 pb-6">
                <h2 className="text-lg font-semibold sm:text-xl">
                  {t('privacyRetentionTitle')}
                </h2>
                <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                  {t('privacyRetentionBody')}
                </p>
              </div>
              <div className="space-y-2 pt-6">
                <h2 className="text-lg font-semibold sm:text-xl">
                  {t('privacySecurityTitle')}
                </h2>
                <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                  {t('privacySecurityBody')}
                </p>
              </div>
            </section>

            {/* 9. Your Rights */}
            <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                  <UserCheck className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    {t('privacyRightsTitle')}
                  </h2>
                  <p className="mt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                    {t('privacyRightsIntro')}
                  </p>
                </div>
              </div>
              <ul className="list-disc space-y-2 ps-5 text-sm leading-7 text-muted-foreground marker:text-brand sm:text-base">
                {privacyRightItems.map((key) => (
                  <li key={key}>{t(key)}</li>
                ))}
              </ul>
              <p className="border-t pt-4 text-sm leading-7 text-muted-foreground sm:text-base">
                {t('privacyRightsContact')}
              </p>
            </section>

            {/* 10. Children, 11. Third-Party Links, 12. Changes */}
            <section className="divide-y divide-border/70 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="space-y-2 pb-6">
                <h2 className="text-lg font-semibold sm:text-xl">
                  {t('privacyChildrenTitle')}
                </h2>
                <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                  {t('privacyChildrenBody')}
                </p>
              </div>
              <div className="space-y-2 py-6">
                <h2 className="text-lg font-semibold sm:text-xl">
                  {t('privacyThirdPartyTitle')}
                </h2>
                <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                  {t('privacyThirdPartyBody')}
                </p>
              </div>
              <div className="space-y-2 pt-6">
                <h2 className="text-lg font-semibold sm:text-xl">
                  {t('privacyChangesTitle')}
                </h2>
                <p className="text-sm leading-7 text-muted-foreground sm:text-base">
                  {t('privacyChangesBody')}
                </p>
              </div>
            </section>

            {/* 13. Contact Us details */}
            <section className="space-y-4 rounded-2xl border bg-card p-6 shadow-xs sm:p-8">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand dark:bg-brand/25 dark:text-brand-readable">
                  <MapPin className="size-5" aria-hidden="true" />
                </div>
                <address className="space-y-2 text-sm not-italic leading-7 text-muted-foreground sm:text-base">
                  <h2 className="text-xl font-semibold text-foreground">
                    {t('privacyContactTitle')}
                  </h2>
                  <p className="font-semibold text-foreground">
                    {t('privacyContactStoreName')}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">
                      {t('privacyContactWebsiteLabel')}:
                    </span>{' '}
                    <a
                      href="http://www.darkalstore.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-readable underline underline-offset-4"
                    >
                      <bdi dir="ltr">http://www.darkalstore.com</bdi>
                    </a>
                  </p>
                  {contactEmails.length > 0 && (
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="font-medium text-foreground">
                        {t('privacyContactEmailLabel')}:
                      </span>
                      <ul className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                        {contactEmails.map((email) => (
                          <li key={email}>
                            <a
                              href={`mailto:${email}`}
                              dir="ltr"
                              className="text-brand-readable underline underline-offset-4"
                            >
                              <bdi dir="ltr">{email}</bdi>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p>
                    <span className="font-medium text-foreground">
                      {t('privacyContactLocationLabel')}:
                    </span>{' '}
                    {contactAddress}
                  </p>
                </address>
              </div>
            </section>

            <LegalContact
              contact={contact}
              title={t('privacyContactTitle')}
              description={t('privacyContactBody')}
              linkLabel={t('contactButton')}
            />
          </>
        )}
      </main>
    </div>
  );
}
