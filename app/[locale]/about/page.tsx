import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { getSiteConfig } from '@/config/site';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'About' });
  const storeName = getSiteConfig().name;
  return {
    title: `${t('title')} | ${storeName}`,
    description: t('description', { storeName }),
  };
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'About' });
  const storeName = getSiteConfig().name;

  return (
    <div>
      <header className="bg-brand px-6 py-12 text-center text-white sm:py-16">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            {t('title')}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/90 sm:text-base">
            {t('description', { storeName })}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
        <section className="max-w-3xl space-y-4 border-b pb-10 sm:pb-12">
          <h2 className="font-serif text-3xl font-semibold sm:text-4xl">
            {t('introTitle', { storeName })}
          </h2>
          <p className="leading-8 text-muted-foreground">
            {t('intro', { storeName })}
          </p>
        </section>

        <div className="grid gap-8 py-10 sm:grid-cols-2 sm:gap-12 sm:py-12">
          {(['offer', 'information', 'jordan'] as const).map((section) => (
            <section key={section} className="space-y-3">
              <h2 className="text-xl font-semibold">{t(`${section}Title`)}</h2>
              <p className="leading-7 text-muted-foreground">
                {t(`${section}Body`)}
              </p>
            </section>
          ))}
        </div>

        <section className="rounded-2xl border bg-card p-6 sm:p-8">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-xl font-semibold">{t('supportTitle')}</h2>
            <p className="leading-7 text-muted-foreground">
              {t('supportBody')}
            </p>
            <Button
              nativeButton={false}
              render={<Link href="/contact" />}
              className="mt-2 bg-brand text-white hover:bg-brand-hover"
            >
              {t('contactButton')}
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
