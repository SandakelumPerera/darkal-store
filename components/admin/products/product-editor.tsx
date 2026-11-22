'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { FormProvider } from 'react-hook-form';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import type { AdminProduct } from '@/data/admin-product';
import { AdminRetry, AdminStatus } from '../admin-status';
import { ProductForm } from './product-form';
import { useAdminProducts } from './admin-products-provider';
import { useProductCode } from './use-product-code';
import { useProductForm } from './use-product-form';
import { useProductSubmission } from './use-product-submission';

function BackToProducts() {
  const t = useTranslations('admin.navigation');
  return (
    <Button variant="outline" nativeButton={false} render={<Link href="/admin/products" />}>
      <ArrowLeft aria-hidden className="rtl:rotate-180" /> {t('backToProducts')}
    </Button>
  );
}

export function EditProduct({ id }: { id: string }) {
  const t = useTranslations('admin.product');
  const common = useTranslations('admin.common');
  const { products, loadError, loadProducts, retryProducts } = useAdminProducts();

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const product = products?.find((item) => item._id === id);
  if (product) return <ProductEditor key={id} product={product} />;

  return (
    <section className="space-y-4">
      <BackToProducts />
      {loadError ? (
        <AdminRetry message={t('loadFailed')} label={common('retry')} onRetry={retryProducts} />
      ) : products ? (
        <div className="rounded-2xl border bg-card p-5"><AdminStatus kind="error">{t('productNotFound')}</AdminStatus></div>
      ) : <AdminStatus kind="loading">{t('loading')}</AdminStatus>}
    </section>
  );
}

export function ProductEditor({ product }: { product?: AdminProduct }) {
  const t = useTranslations('admin.product');
  const { products } = useAdminProducts();
  const save = useProductSubmission(product?._id);
  const { form, submit, submitting } = useProductForm(product, save);
  const code = useProductCode(form, product?._id);

  return (
    <>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">{t('products')}</h1>
          {products && <p className="mt-1 text-sm text-muted-foreground">{t('productCount', { count: products.length })}</p>}
        </div>
        <BackToProducts />
      </header>
      <FormProvider {...form}>
        <ProductForm code={code} editing={Boolean(product)} submitting={submitting} onSubmit={submit} />
      </FormProvider>
    </>
  );
}
