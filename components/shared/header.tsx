import { useTranslations } from 'next-intl';

import { Link } from '@/utils/i18n/routing';

import { ThemeSwitch } from './theme-switch';
import { LanguageSwitcher } from './language-switcher';
import { MobileNavigation, NavigationTools } from './navigation-tools';
import Image from 'next/image';

import Logo from '../../public/logo-01-low-web.png';

export function Header({ storeName }: { storeName: string }) {
  const t = useTranslations('Header');

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <div className="flex items-center gap-2">
          <MobileNavigation storeName={storeName} />
          {/* Brand */}
          <Link href="/" className="text-xl font-semibold tracking-tight">
            <Image src={Logo} alt={storeName} width={150} height={75} />
          </Link>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-8 md:flex"
        >
          <Link
            href="/"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {t('home')}
          </Link>

          <Link
            href="/products"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {t('shop')}
          </Link>

          <Link
            href="/offers"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {t('offers')}
          </Link>

          <Link
            href="/about"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {t('about')}
          </Link>

          <Link
            href="/contact"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {t('contact')}
          </Link>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeSwitch />
        </div>
      </div>
      <NavigationTools />
    </header>
  );
}
