'use client';

import { useEffect } from 'react';
import { ArrowLeft, RefreshCw, WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('ErrorBoundary');

  useEffect(() => {
    console.error('[LocaleError]', error.digest ?? error.message);
  }, [error]);

  return (
    <section className="relative flex min-h-[70vh] items-center justify-center overflow-hidden bg-muted/30 px-4 py-16 sm:px-6 sm:py-24 dark:bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-brand/10 to-transparent dark:from-brand/20"
      />

      <div className="relative mx-auto w-full max-w-xl rounded-2xl border bg-card p-8 text-center shadow-sm sm:p-12">
        <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-brand-soft text-brand dark:bg-brand/25 dark:text-brand-readable">
          <WifiOff className="size-8" aria-hidden="true" />
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-readable">
          {t('badge')}
        </p>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t('title')}
        </h1>

        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground sm:text-base">
          {t('description')}
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            type="button"
            onClick={reset}
            className="w-full rounded-full bg-brand px-6 text-white hover:bg-brand-hover sm:w-auto"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            {t('retry')}
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/" />}
            className="w-full rounded-full px-6 text-brand-readable sm:w-auto"
          >
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
            {t('backHome')}
          </Button>
        </div>
      </div>
    </section>
  );
}
