import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { deliveryPath } from './delivery-api';

export function DeliveryField({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  const t = useTranslations('admin.delivery');
  return (
    <label className="block min-w-0 space-y-2 text-sm font-medium">
      <span>{label}</span>
      {children}
      {error && <span role="alert" className="block text-xs text-destructive">{t.has(error) ? t(error) : t('invalidRequest')}</span>}
    </label>
  );
}

export function DeliveryHeader({ title }: { title: string }) {
  const t = useTranslations('admin.delivery');
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">{title}</h1>
      <Button variant="outline" nativeButton={false} render={<Link href={deliveryPath} />}>
        <ArrowLeft className="rtl:rotate-180" /> {t('back')}
      </Button>
    </header>
  );
}
