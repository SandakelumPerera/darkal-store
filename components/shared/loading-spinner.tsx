import { getTranslations } from 'next-intl/server';
import Image from 'next/image';

export async function RouteLoading() {
  const t = await getTranslations('Loading');

  return (
    <div className="flex min-h-[50vh] items-center justify-center px-6" role="status" aria-label={t('label')}>
      <Image src="/loading.gif" width={80} height={80} alt="" unoptimized aria-hidden="true" />
      <span className="sr-only">{t('label')}</span>
    </div>
  );
}
