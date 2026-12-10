'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { countdownParts } from '@/utils/countdown';

export default function OfferCountdown({
  targetDate,
}: {
  targetDate: string | Date;
}) {
  const t = useTranslations('Offers.countdown');
  // A stable first render avoids server/client clock hydration differences.
  const [now, setNow] = useState<number | null>(null);
  const target = new Date(targetDate).getTime();

  useEffect(() => {
    const update = () => {
      setNow(Date.now());
      if (!Number.isFinite(target) || Date.now() >= target)
        clearInterval(interval);
    };
    const interval = setInterval(update, 1000);
    update();
    return () => clearInterval(interval);
  }, [target]);

  const remaining = now === null ? null : countdownParts(targetDate, now);

  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={t('title')}
      className="w-full rounded-2xl bg-[#f7e7e9] p-3.5 text-center shadow-xs dark:bg-muted/80 sm:w-auto sm:p-4"
    >
      <p className="mb-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#5c0d24] dark:text-foreground">
        <Clock className="size-3.5 shrink-0" aria-hidden="true" />
        <span>{remaining?.ended ? t('ended') : t('title')}</span>
      </p>

      <div
        dir="ltr"
        className="grid grid-cols-4 gap-2 sm:flex sm:items-center sm:justify-center sm:gap-2.5"
      >
        {(['days', 'hours', 'minutes', 'seconds'] as const).map((unit) => (
          <div
            key={unit}
            className="flex min-w-0 flex-col items-center justify-center rounded-xl bg-[#5c0d24] px-2.5 py-2 text-white shadow-xs dark:bg-primary dark:text-primary-foreground sm:min-w-[62px] sm:px-3 sm:py-2.5"
          >
            <span className="text-lg font-bold leading-none tabular-nums sm:text-xl">
              {remaining ? String(remaining[unit]).padStart(2, '0') : '--'}
            </span>
            <span className="mt-1.5 text-[10px] font-medium capitalize tracking-wide text-white/90 dark:text-primary-foreground/90">
              {t(unit)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
