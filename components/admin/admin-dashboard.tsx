'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { LogOut, Plus, Search } from 'lucide-react';
import { LanguageSwitcher } from '@/components/shared/language-switcher';
import { ThemeSwitch } from '@/components/shared/theme-switch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { adminCategories } from '@/data/admin-categories';
import { AdminLogin } from './admin-login';
import { ProductForm } from './product-form';
import { ProductDashboard } from './product-dashboard';
import type { Locale, Product, ProductFormState } from './admin-types';
import { createEmptyProductForm, createEditProductForm, createProductFormData } from './product-form-data';
import { adminRequest } from './admin-api';

export default function AdminDashboard() {
  const t = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [unavailableOnly, setUnavailableOnly] = useState(false);
  const [form, setForm] = useState<ProductFormState>(createEmptyProductForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const body = await adminRequest('/api/admin/products', { cache: 'no-store' });
      setProducts(body.products ?? []);
    } catch (caught) {
      toast.add({ type: 'error', title: t('loadFailed'), description: caught instanceof Error ? caught.message : undefined });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetch('/api/admin/session', { cache: 'no-store' })
      .then((response) => response.json())
      .then((body: { authenticated: boolean }) => {
        setAuthenticated(body.authenticated);
        if (body.authenticated) void loadProducts();
      })
      .catch(() => toast.add({ type: 'error', title: t('loadFailed') }))
      .finally(() => setChecking(false));
  }, [loadProducts, t]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(locale);
    const categoryName = adminCategories.find((category) => category.slug === categoryFilter)?.name.en;
    return products.filter((product) => [
      product.sku,
      product.name?.en,
      product.name?.ar,
      product.description.en,
      product.description.ar,
      product.category.en,
      product.category.ar,
    ].some((value) => value && (!query || value.toLocaleLowerCase(locale).includes(query))))
      .filter((product) => !categoryFilter || product.category.en === categoryName)
      .filter((product) => !featuredOnly || product.featured)
      .filter((product) => !unavailableOnly || !product.availability);
  }, [products, search, locale, categoryFilter, featuredOnly, unavailableOnly]);

  const money = useMemo(() => new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-JO', {
    style: 'currency',
    currency: 'JOD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }), [locale]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      await adminRequest('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: data.get('username'), password: data.get('password') }),
      });
      setAuthenticated(true);
      await loadProducts();
    } catch (caught) {
      toast.add({ type: 'error', title: t('loginFailed'), description: caught instanceof Error ? caught.message : undefined });
    }
  }

  function openCreate() {
    setEditingId(null);
    setForm(createEmptyProductForm());
    setShowForm(true);
  }

  function openEdit(product: Product) {
    setEditingId(product._id);
    setForm(createEditProductForm(product));
    setShowForm(true);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      const data = createProductFormData(form, t);
      const response = await adminRequest(
        editingId ? `/api/admin/products/${editingId}` : '/api/admin/products',
        { method: editingId ? 'PUT' : 'POST', body: data },
      );
      const saved = response.product;
      if (!saved) throw new Error(t('saveFailed'));
      console.info('Saved product', {
        product: saved,
        imageUrls: response.imageUrls ?? saved.product_image_urls,
      });
      setProducts((current) => editingId
        ? current.map((product) => product._id === editingId ? saved : product)
        : [saved, ...current]);
      closeForm();
      toast.add({ type: 'success', title: t('saveSuccess') });
    } catch (caught) {
      toast.add({ type: 'error', title: editingId ? t('updateFailed') : t('addFailed'), description: caught instanceof Error ? caught.message : undefined });
    } finally {
      setLoading(false);
    }
  }

  async function deleteProduct(product: Product) {
    setLoading(true);
    try {
      await adminRequest(`/api/admin/products/${product._id}`, { method: 'DELETE' });
      setProducts((current) => current.filter((item) => item._id !== product._id));
      setDeleteTarget(null);
      toast.add({ type: 'success', title: t('deleteSuccess') });
    } catch (caught) {
      toast.add({ type: 'error', title: t('deleteFailed'), description: caught instanceof Error ? caught.message : undefined });
    } finally {
      setLoading(false);
    }
  }

  async function updateAvailability(product: Product, availability: boolean) {
    setLoading(true);
    try {
      const body = await adminRequest(`/api/admin/products/${product._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ availability }),
      });
      const updated = body.product;
      if (!updated) throw new Error(t('availabilityUpdateFailed'));
      setProducts((current) => current.map((item) => item._id === product._id ? updated : item));
    } catch (caught) {
      toast.add({ type: 'error', title: t('availabilityUpdateFailed'), description: caught instanceof Error ? caught.message : undefined });
    } finally {
      setLoading(false);
    }
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(createEmptyProductForm());
  }

  async function logout() {
    try {
      await adminRequest('/api/admin/login', { method: 'DELETE' });
      setAuthenticated(false);
      setProducts([]);
      closeForm();
    } catch {
      toast.add({ type: 'error', title: t('signOutFailed') });
    }
  }

  if (checking) return <div className="grid min-h-screen place-items-center text-muted-foreground">{t('checkingAccess')}</div>;
  if (!authenticated) return <AdminLogin onSubmit={login} />;

  return (
    <section className="mx-auto min-h-screen max-w-7xl px-4 py-6 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div>
          <p className="text-sm font-medium text-brand-readable">{t('workspace')}</p>
          <h1 className="text-3xl font-semibold">{t('products')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('productCount', { count: products.length })}</p>
        </div>
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeSwitch />
          <Button variant="outline" onClick={logout}><LogOut /> {t('signOut')}</Button>
        </div>
      </header>

      {!showForm && (
        <div className="mb-5 flex flex-wrap gap-3">
          <div className="relative min-w-64 flex-1">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} className="ps-9" placeholder={t('searchPlaceholder')} />
          </div>
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label={t('filterByCategory')} className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="">{t('allCategories')}</option>
            {adminCategories.map((category) => <option key={category.slug} value={category.slug}>{category.name[locale]}</option>)}
          </select>
          <label className="flex h-9 items-center gap-2 rounded-md border px-3 text-sm"><input type="checkbox" checked={featuredOnly} onChange={(event) => setFeaturedOnly(event.target.checked)} className="size-4 accent-primary" />{t('featuredOnly')}</label>
          <label className="flex h-9 items-center gap-2 rounded-md border px-3 text-sm"><input type="checkbox" checked={unavailableOnly} onChange={(event) => setUnavailableOnly(event.target.checked)} className="size-4 accent-primary" />{t('unavailableOnly')}</label>
          <Button onClick={openCreate} className="bg-brand hover:bg-brand-hover"><Plus /> {t('addProduct')}</Button>
        </div>
      )}


      {showForm ? (
        <ProductForm form={form} setForm={setForm} editing={Boolean(editingId)} productId={editingId ?? undefined} loading={loading} onSubmit={saveProduct} onClose={closeForm} />
      ) : (
        <ProductDashboard products={filteredProducts} locale={locale} loading={loading} money={money} onEdit={openEdit} onDelete={setDeleteTarget} onAvailabilityChange={updateAvailability} />
      )}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open && !loading) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteConfirm', { sku: deleteTarget?.sku ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" className="bg-destructive text-white hover:bg-destructive/90" disabled={loading} onClick={() => { if (deleteTarget) void deleteProduct(deleteTarget); }}>{t('deleteTitle')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
