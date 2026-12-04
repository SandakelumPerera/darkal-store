import { LoaderCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

export async function RouteLoading() {
  const t = await getTranslations('Loading');

  return (
    <div className="flex min-h-[50vh] items-center justify-center px-6" role="status" aria-label={t('label')}>
      <LoaderCircle className="size-7 animate-spin text-brand-readable motion-reduce:animate-none" aria-hidden="true" />
      <span className="sr-only">{t('label')}</span>
    </div>
  );
}
