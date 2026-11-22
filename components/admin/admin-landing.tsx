'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/utils/i18n/routing';

import { AdminStatus } from './admin-status';

export function AdminLanding() {
  const router = useRouter();
  const t = useTranslations('admin.product');

  useEffect(() => {
    // Preserve the storefront guard's sign-out destination.
    router.replace(`/admin/products${window.location.search}`);
  }, [router]);

  return <AdminStatus kind="loading">{t('loading')}</AdminStatus>;
}