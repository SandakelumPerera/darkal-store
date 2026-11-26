'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useAdminResource } from '../use-admin-resource';
import { AdminRetry, AdminStatus } from '../admin-status';
import { deliveryRequestCode, getCity, getSettings } from './delivery-api';
import { CityForm } from './city-form';
import { SettingsForm } from './settings-form';
import { DeliveryHeader } from './delivery-field';

function EditorStatus({ error, retry, settings = false }: { error?: unknown; retry: () => void; settings?: boolean }) {
  const t = useTranslations('admin.delivery');
  const common = useTranslations('admin.common');
  const code = deliveryRequestCode(error, 'loadFailed');
  return (
    <>
      <DeliveryHeader title={t(settings ? 'settings' : 'edit')} />
      {!error ? <AdminStatus kind="loading">{t('loading')}</AdminStatus>
        : <AdminRetry message={t.has(code) ? t(code) : t('loadFailed')} label={common('retry')} onRetry={retry} />}
    </>
  );
}

export function EditDeliveryCity({ id }: { id: string }) {
  const load = useCallback((signal: AbortSignal) => getCity(id, signal), [id]);
  const { result, retry } = useAdminResource(load);
  return result?.data ? <CityForm entry={result.data} /> : <EditorStatus error={result?.error} retry={retry} />;
}

export function EditDeliverySettings() {
  const { result, retry } = useAdminResource(getSettings);
  return result?.data ? <SettingsForm entry={result.data} /> : <EditorStatus settings error={result?.error} retry={retry} />;
}
