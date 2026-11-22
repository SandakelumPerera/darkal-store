'use client';

import { useCallback, useMemo } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import type { AdminProduct } from '@/data/admin-product';
import type { AdminBundleOffer } from '@/data/bundle-offer';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { AdminRetry, AdminStatus } from '../admin-status';
import { useAdminResource } from '../use-admin-resource';
import { loadOfferEditor, offerRequestCode, offersPath } from './offer-api';
import { OfferForm } from './offer-form';
import { useOfferForm } from './use-offer-form';

export function OfferEditor({ id }: { id?: string }) {
  const t = useTranslations('admin.offers');
  const common = useTranslations('admin.common');
  const load = useCallback((signal: AbortSignal) => loadOfferEditor(signal, id), [id]);
  const { result, retry } = useAdminResource(load);
  const error = result && !result.data ? offerRequestCode(result.error, 'loadFailed') : undefined;

  return (
    <>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">{t(id ? 'edit' : 'create')}</h1>
        <Button variant="outline" nativeButton={false} render={<Link href={offersPath} />}>
          <ArrowLeft aria-hidden className="rtl:rotate-180" /> {t('back')}
        </Button>
      </header>
      {result?.data ? <LoadedOfferForm key={result.revision} {...result.data} />
        : error ? <AdminRetry message={t.has(error) ? t(error) : t('loadFailed')} label={common('retry')} onRetry={retry} />
        : <AdminStatus kind="loading">{t('loading')}</AdminStatus>}
    </>
  );
}

function LoadedOfferForm({ offer, products }: { offer?: AdminBundleOffer; products: AdminProduct[] }) {
  const pricingProducts = useMemo(() => new Map(products.map((product) => [product._id, product])), [products]);
  const { form, submit, submitting } = useOfferForm(pricingProducts, offer);

  return (
    <FormProvider {...form}>
      <OfferForm offer={offer} products={products} pricingProducts={pricingProducts} onSubmit={submit} submitting={submitting} />
    </FormProvider>
  );
}
