'use client';

import { useTranslations } from 'next-intl';
import { useAdminResource } from '../use-admin-resource';
import { listOrders, orderErrorCode } from './order-api';
import { OrderTable } from './order-table';

export function OrderList() {
  const t = useTranslations('admin.orders');
  const { result, retry } = useAdminResource(listOrders);
  const code = result && !result.data ? orderErrorCode(result.error) : null;
  return (
    <section>
      <h1 className="mb-2 text-3xl font-semibold">{t('title')}</h1>
      <p className="mb-5 text-muted-foreground">{t('description')}</p>
      <OrderTable data={result?.data} retry={retry} error={code ? t(t.has(code) ? code : 'loadFailed') : undefined} />
    </section>
  );
}
