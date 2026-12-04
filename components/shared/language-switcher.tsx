'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { usePathname, useRouter, type Locale } from '@/utils/i18n/routing';

export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const t = useTranslations('Controls');
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const targetLocale: Locale = locale === 'en' ? 'ar' : 'en';

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={isPending}
      lang={targetLocale}
      dir={targetLocale === 'ar' ? 'rtl' : 'ltr'}
      aria-label={t(targetLocale === 'ar' ? 'switchToArabic' : 'switchToEnglish')}
      onClick={() => startTransition(() => router.replace(`${pathname}${window.location.search}`, { locale: targetLocale }))}
      className="font-semibold"
    >
      {targetLocale === 'ar' ? t('arabic') : 'EN'}
    </Button>
  );
}
