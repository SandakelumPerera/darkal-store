'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { countdownParts } from '@/utils/countdown';

export default function OfferCountdown({ targetDate }: { targetDate: string | Date }) {
  const t = useTranslations('Offers.countdown');
  // A stable first render avoids server/client clock hydration differences.
  const [now, setNow] = useState<number | null>(null);
  const target = new Date(targetDate).getTime();

  useEffect(() => {
    const update = () => {
      setNow(Date.now());
      if (!Number.isFinite(target) || Date.now() >= target) clearInterval(interval);
    };
    const interval = setInterval(update, 1000);
    update();
    return () => clearInterval(interval);
  }, [target]);

  const remaining = now === null ? null : countdownParts(targetDate, now);
  return (
    <fieldset className="w-full max-w-sm border border-brand-readable/60 px-3 pb-4 text-brand-readable sm:px-5">
      <legend className="mx-auto px-3 text-center text-sm font-semibold">
        {remaining?.ended ? t('ended') : t('title')}
      </legend>
      <div role="timer" aria-live="off" aria-label={t('title')} dir="ltr" className="mt-2 flex items-start justify-center gap-1 sm:gap-3">
        {(['days', 'hours', 'minutes', 'seconds'] as const).map((unit, index) => (
          <div key={unit} className="contents">
            {index > 0 && <span aria-hidden="true" className="text-2xl font-bold leading-10 sm:text-3xl">:</span>}
            <div className="min-w-10 text-center sm:min-w-12">
              <span className="block text-3xl font-bold leading-10 tabular-nums sm:text-4xl">
                {remaining ? String(remaining[unit]).padStart(2, '0') : '--'}
              </span>
              <span className="mt-1 block text-xs uppercase">{t(unit)}</span>
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
