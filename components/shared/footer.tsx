import { useTranslations } from 'next-intl';

import { Link } from '@/utils/i18n/routing';

export function Footer() {
  const t = useTranslations('Footer');

  return (
    <footer className="border-t bg-background">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-3">
          {/* Brand */}
          <div className="space-y-4">
            <Link href="/" className="text-xl font-semibold tracking-tight">
              ATELIER.
            </Link>

            <p className="max-w-xs text-sm leading-7 text-muted-foreground">
              {t('tagline')}
            </p>
          </div>

          {/* Quick Links */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">{t('quickLinks')}</h3>

            <nav className="flex flex-col items-start gap-3 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground">
                {t('home')}
              </Link>

              <Link href="/products" className="hover:text-foreground">
                {t('shop')}
              </Link>
              <Link href="/offers" className="hover:text-foreground">{t('offers')}</Link>

              <Link href="/about" className="hover:text-foreground">
                {t('about')}
              </Link>

              <Link href="/contact" className="hover:text-foreground">
                {t('contact')}
              </Link>
            </nav>
          </div>

          {/* Brand Message */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">ATELIER.</h3>

            <p className="text-sm leading-7 text-muted-foreground">
              Designed with intention. Made for everyday living.
            </p>
          </div>
        </div>

        <div className="mt-16 border-t pt-8">
          <p className="text-xs text-muted-foreground">
            © 2026 ATELIER. {t('copyright')}
          </p>
        </div>
      </div>
    </footer>
  );
}
