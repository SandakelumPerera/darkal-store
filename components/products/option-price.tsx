'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { highestDiscountPercentage, type OptionPrice as Price } from '@/utils/option-pricing';
import { formatPrice } from '@/utils/money';

const serverSnapshot = () => false;

function subscribeToExpiry(deadline: number, notify: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    const delay = deadline - Date.now();
    if (delay <= 0) notify();
    else timer = setTimeout(schedule, Math.min(delay, 2147483647));
  }
  schedule();
  return () => clearTimeout(timer);
}

function useDiscountExpired(price: Price) {
  const deadline = price.hasDiscount ? price.expiresAt : null;
  const snapshot = useCallback(() => deadline !== null && Date.now() >= deadline, [deadline]);
  const subscribe = useCallback(
    (notify: () => void) => deadline === null ? () => {} : subscribeToExpiry(deadline, notify),
    [deadline],
  );
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

export function DiscountBadge({ prices }: { prices: readonly Price[] }) {
  const t = useTranslations('OptionPrice');
  const subscribe = useCallback((notify: () => void) => {
    const unsubscribe = prices.flatMap(({ hasDiscount, expiresAt }) =>
      hasDiscount && expiresAt !== null ? [subscribeToExpiry(expiresAt, notify)] : [],
    );
    return () => unsubscribe.forEach((stop) => stop());
  }, [prices]);
  const percentage = useSyncExternalStore(
    subscribe,
    () => highestDiscountPercentage(prices),
    () => highestDiscountPercentage(prices, -Infinity),
  );
  if (!percentage) return null;

  return (
    <span
      dir="ltr"
      className="absolute end-3 top-3 z-10 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold leading-none text-white shadow-sm dark:bg-emerald-500 dark:text-emerald-950"
    >
      {t('cardBadge', { percentage })}
    </span>
  );
}

export function OptionPrice({
  price,
  locale,
  compact = false,
  card = false,
}: {
  price: Price;
  locale: string;
  compact?: boolean;
  card?: boolean;
}) {
  const t = useTranslations('OptionPrice');
  const expired = useDiscountExpired(price);
  if (!price.hasDiscount || expired) return <>{formatPrice(price.originalPrice, locale)}</>;

  if (card) {
    return (
      <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <strong className="text-brand-readable">{formatPrice(price.finalPrice, locale)}</strong>
        <del className="text-[0.72em] font-medium text-muted-foreground">{formatPrice(price.originalPrice, locale)}</del>
      </span>
    );
  }

  return <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1">
    {!compact && <del className="text-[0.8em] font-normal text-muted-foreground">{formatPrice(price.originalPrice, locale)}</del>}
    <strong>{formatPrice(price.finalPrice, locale)}</strong>
    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-readable">{t('badge', { percentage: price.discountPercentage })}</span>
  </span>;
}

export function OptionMenuPrice({ optionKey, price, locale }: {
  optionKey: string;
  price: Price;
  locale: string;
}) {
  const expired = useDiscountExpired(price);
  const discounted = price.hasDiscount && !expired;

  return <>
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
      <span className="break-words text-[13px] font-medium leading-5">{optionKey}</span>
      {discounted && (
        <span dir="ltr" className="shrink-0 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
          -{price.discountPercentage}%
        </span>
      )}
    </span>
    <span className="ms-auto flex shrink-0 flex-col items-end text-[13px] leading-4 tabular-nums">
      <strong className="font-semibold">{formatPrice(discounted ? price.finalPrice : price.originalPrice, locale)}</strong>
      {discounted && <del className="text-[11px] font-normal text-muted-foreground">{formatPrice(price.originalPrice, locale)}</del>}
    </span>
  </>;
}
