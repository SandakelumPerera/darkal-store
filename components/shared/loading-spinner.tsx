import { LoaderCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import Image from 'next/image';

import Loading from '../../public/loading.gif';

export async function RouteLoading() {
  const t = await getTranslations('Loading');

  return (
    <div
      className="flex h-screen items-center justify-center"
      role="status"
      aria-label={t('label')}
    >
      <LoaderCircle
        className="size-7 animate-spin text-brand-readable motion-reduce:animate-none"
        aria-hidden="true"
      />
      <span className="sr-only">{t('label')}</span>
    </div>
  );
}
