'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import { Monitor, Moon, Sun } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// Keep the hydration placeholder until the browser can read the selected theme.
const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const t = useTranslations('Controls');
  const tooltip = useTranslations('Tooltip');

  const mounted = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot);

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-label={t('theme')} disabled>
        <Sun className="size-4" />
      </Button>
    );
  }

  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger render={
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" aria-label={t('theme')}>
            <Icon className="size-4" />
            <span className="sr-only">{t('theme')}</span>
          </Button>
        }
      />
        } />
        <TooltipContent side="bottom">{tooltip('theme')}</TooltipContent>
      </Tooltip>

      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme('light')}>
          <Sun className="me-2 size-4" />
          {t('light')}
        </DropdownMenuItem>

        <DropdownMenuItem onClick={() => setTheme('dark')}>
          <Moon className="me-2 size-4" />
          {t('dark')}
        </DropdownMenuItem>

        <DropdownMenuItem onClick={() => setTheme('system')}>
          <Monitor className="me-2 size-4" />
          {t('system')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
