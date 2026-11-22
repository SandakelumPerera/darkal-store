'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Link, useRouter } from '@/utils/i18n/routing';
import type { AdminProduct } from '@/data/admin-product';
import { ProductForm } from './product-form';
import { createProductFormData } from './product-form-data';
import { useProductForm } from './use-product-form';
import { useAdminProducts } from './admin-products-provider';
import { saveProduct } from './product-api';

export function EditProduct({ id }: { id: string }) {
  const t = useTranslations('admin');
  const { products, loadError, loadProducts } = useAdminProducts();

  useEffect(() => { loadProducts(); }, [loadProducts]);

  if (!products && !loadError) return <p className="py-20 text-center text-muted-foreground">{t('loading')}</p>;

  const product = products?.find((item) => item._id === id);
  if (product) return <ProductEditor key={id} product={product} />;

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-5">
      <p role="alert">{loadError ? t('loadFailed') : t('productNotFound')}</p>
      <Button variant="outline" nativeButton={false} render={<Link href="/admin/products" />}>{t('products')}</Button>
    </div>
  );
}

export function ProductEditor({ product }: { product?: AdminProduct }) {
  const t = useTranslations('admin');
  const router = useRouter();
  const { products, updateProducts } = useAdminProducts();
  const formState = useProductForm(product);
  const [saving, setSaving] = useState(false);

  function close() {
    router.replace('/admin/products');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const data = createProductFormData(formState.form, t);
      const { product: saved } = await saveProduct(data, product?._id);
      if (!saved) throw new Error(t('saveFailed'));
      updateProducts((current) => {
        return product
          ? current.map((item) => item._id === product._id ? saved : item)
          : [saved, ...current.filter((item) => item._id !== saved._id)];
      });
      toast.add({ type: 'success', title: t('saveSuccess') });
      router.replace('/admin/products');
    } catch (caught) {
      toast.add({
        type: 'error',
        title: product ? t('updateFailed') : t('addFailed'),
        description: caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="mb-5">
        <h1 className="text-3xl font-semibold">{t('products')}</h1>
        {products && <p className="mt-1 text-sm text-muted-foreground">{t('productCount', { count: products.length })}</p>}
      </header>
      <ProductForm
        state={formState}
        editing={Boolean(product)}
        loading={saving}
        onSubmit={submit}
        onClose={close}
      />
    </>
  );
}
