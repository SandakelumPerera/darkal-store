'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/utils/i18n/routing';

export function AdminLanding() {
  const router = useRouter();
  const t = useTranslations('admin');

  useEffect(() => {
    // Preserve the storefront guard's sign-out destination.
    router.replace(`/admin/products${window.location.search}`);
  }, [router]);

  return <p className="py-20 text-center text-muted-foreground">{t('loading')}</p>;
}