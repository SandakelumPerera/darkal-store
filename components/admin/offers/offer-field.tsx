import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

export function OfferError({ code }: { code?: string }) {
  const t = useTranslations('admin.offers');
  if (!code) return null;
  return <span role="alert" className="block text-xs font-normal text-destructive">{t.has(code) ? t(code) : t('invalidRequest')}</span>;
}

export function OfferField({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 space-y-2 text-sm font-medium">
      {label}
      {children}
      <OfferError code={error} />
    </label>
  );
}
