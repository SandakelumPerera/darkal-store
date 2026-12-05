import { getPageMetadata } from '@/lib/page-metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ContactForm } from '@/components/contact-form';
import { ContactInformation } from '@/components/contact-information';
import { ContactMap } from '@/components/contact-map';
import { getContactDetails } from '@/data/contact';
import { getSiteConfig } from '@/config/site';

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata({ params }: Props) {
  return getPageMetadata(params, 'contact');
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Contact' });
  const details = await getContactDetails();

  return (
    <div>
      <section
        className="bg-brand px-6 py-12 text-center text-white sm:py-16"
        aria-labelledby="contact-title"
      >
        <div className="mx-auto max-w-2xl">
          <h1
            id="contact-title"
            className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl"
          >
            {t('title')}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
            {t('description')}
          </p>
        </div>
      </section>
      <section
        className="bg-[#faf9f6] px-4 py-8 dark:bg-muted/20 sm:px-6 sm:py-12"
        aria-label={t('supportSection')}
      >
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ContactInformation locale={locale} details={details} />
            <ContactForm />
          </div>
          {details.mapEmbedUrl && <ContactMap locale={locale} details={details} storeName={getSiteConfig().name} />}
        </div>
      </section>
    </div>
  );
}
