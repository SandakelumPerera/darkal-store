'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from '@/utils/i18n/routing';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export function CheckoutLoading() {
  const t = useTranslations('Checkout');
  return <div role="status" className="space-y-6" aria-label={t('loading')}>
    <p className="text-muted-foreground">{t('loading')}</p>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_25rem]"><Skeleton className="h-96 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></div>
  </div>;
}
export function CheckoutUnavailable() {
  const t = useTranslations('Checkout');
  const router = useRouter();
  return <div role="alert" className="space-y-4 rounded-2xl border p-6">
    <p>{t('errors.configurationUnavailable')}</p>
    <Button variant="outline" onClick={() => router.refresh()}>{t('retry')}</Button>
  </div>;
}
