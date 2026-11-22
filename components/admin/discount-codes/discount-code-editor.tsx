'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import type { AdminDiscountCode } from '@/data/discount-code';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { AdminRetry, AdminStatus } from '../admin-status';
import { discountCodesPath, discountRequestCode, getDiscountCode } from './discount-code-api';
import { DiscountCodeForm } from './discount-code-form';
import { useDiscountCodeForm } from './use-discount-code-form';
import { useAdminResource } from '../use-admin-resource';

function EditorHeader({ editing }: { editing: boolean }) {
  const t = useTranslations('admin.discount.codes');
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-semibold">{t(editing ? 'edit' : 'create')}</h1>
      <Button variant="outline" nativeButton={false} render={<Link href={discountCodesPath} />}>
        <ArrowLeft aria-hidden className="rtl:rotate-180" /> {t('back')}
      </Button>
    </header>
  );
}

export function EditDiscountCode({ id }: { id: string }) {
  const t = useTranslations('admin.discount.codes');
  const common = useTranslations('admin.common');
  const load = useCallback((signal: AbortSignal) => getDiscountCode(id, signal), [id]);
  const { result, retry } = useAdminResource(load);
  if (result?.data) return <DiscountCodeEditor entry={result.data} />;

  const error = result && discountRequestCode(result.error, 'loadFailed');
  return (
    <>
      <EditorHeader editing />
      {!error ? <AdminStatus kind="loading">{t('loading')}</AdminStatus>
        : error === 'notFound' || error === 'invalidId'
          ? <div className="rounded-2xl border bg-card p-5"><AdminStatus kind="error">{t('notFound')}</AdminStatus></div>
          : <AdminRetry message={t.has(error) ? t(error) : t('loadFailed')} label={common('retry')} onRetry={retry} />}
    </>
  );
}

export function DiscountCodeEditor({ entry }: { entry?: AdminDiscountCode }) {
  const { form, submit, submitting } = useDiscountCodeForm(entry);

  return (
    <>
      <EditorHeader editing={Boolean(entry)} />
      <DiscountCodeForm entry={entry} form={form} onSubmit={submit} submitting={submitting} />
    </>
  );
}
