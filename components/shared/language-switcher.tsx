'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Languages } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { usePathname, useRouter } from '@/utils/i18n/routing';

import type { Locale } from '@/utils/i18n/routing';

export function LanguageSwitcher() {
  const locale = useLocale() as Locale;
  const t = useTranslations('Controls');
  const tooltip = useTranslations('Tooltip');

  const router = useRouter();
  const pathname = usePathname();

  const [isPending, startTransition] = useTransition();

  function changeLanguage(nextLocale: Locale) {
    if (nextLocale === locale) return;

    startTransition(() => {
      router.replace(pathname, {
        locale: nextLocale,
      });
    });
  }

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger disabled={isPending} render={
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('language')}
            disabled={isPending}
          />
        }
      >
        <Languages className="size-4" />
        <span className="sr-only">{t('language')}</span>
      </DropdownMenuTrigger>
        } />
        <TooltipContent side="bottom">{tooltip('language')}</TooltipContent>
      </Tooltip>

      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => changeLanguage('en')}
          disabled={isPending}
        >
          <span className="me-2">🇬🇧</span>
          {t('english')}
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => changeLanguage('ar')}
          disabled={isPending}
        >
          <span className="me-2">🇸🇦</span>
          {t('arabic')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
