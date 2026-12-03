'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/utils/money';
import type { PublicDiscountCode } from '@/data/public-discount-codes';

export function DiscountCodeCard({ discount }: { discount: PublicDiscountCode }) {
  const t = useTranslations('Promotions');
  const locale = useLocale();
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  async function copy() {
    try { await navigator.clipboard.writeText(discount.code); setCopyStatus('copied'); }
    catch { setCopyStatus('failed'); }
  }
  return <article className="rounded-2xl border bg-card p-4 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-medium text-muted-foreground">{t('code')}</p>
        <h3 className="font-mono text-lg font-bold tracking-wide"><bdi>{discount.code}</bdi></h3></div>
      <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
        <Copy aria-hidden="true" />{t(copyStatus === 'copied' ? 'copied' : 'copy')}
      </Button>
    </div>
    {copyStatus !== 'idle' && <p role="status" className={`mt-2 text-xs ${copyStatus === 'failed' ? 'text-destructive' : 'text-emerald-700 dark:text-emerald-300'}`}>
      {t(copyStatus === 'copied' ? 'copied' : 'copyFailed')}</p>}
    <p className="mt-3 font-semibold">{discount.type === 'percentage'
      ? t('percentOff', { value: discount.value })
      : t('amountOff', { value: formatPrice(discount.value, locale) })}</p>
    {discount.minimumSubtotalFils > 0 && <p className="mt-1 text-sm text-muted-foreground">
      {t('minimumSpend', { value: formatPrice(discount.minimumSubtotalFils, locale) })}</p>}
    <p className="mt-2 text-xs text-muted-foreground">{t('expires', { date: new Intl.DateTimeFormat(locale, {
      numberingSystem: 'latn', dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Amman',
    }).format(new Date(discount.expiresAt)) })}</p>
  </article>;
}
