'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Boxes, ClipboardList, KeyRound, LogOut, Package, Tag, Truck } from 'lucide-react';
import { LanguageSwitcher } from '@/components/shared/language-switcher';
import { ThemeSwitch } from '@/components/shared/theme-switch';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { Link, usePathname, useRouter } from '@/utils/i18n/routing';
import { AdminRequestError, adminRequest, getAdminSession } from './admin-api';
import { AdminStatus, PendingLabel } from './admin-status';
import { AdminLogin } from './admin-login';
import { discountCodesPath } from './discount-codes/discount-code-api';
import { offersPath } from './offers/offer-api';
import { deliveryPath } from './delivery/delivery-api';
import { ordersPath } from './orders/order-api';
import { AdminProductsProvider } from './products/admin-products-provider';

export function AdminWorkspace({ children }: { children: React.ReactNode }) {
  const t = useTranslations('admin.navigation');
  const product = useTranslations('admin.product');
  const auth = useTranslations('admin.auth');
  const account = useTranslations('admin.account');
  const discount = useTranslations('admin.discount.codes');
  const offers = useTranslations('admin.offers');
  const delivery = useTranslations('admin.delivery');
  const orders = useTranslations('admin.orders');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const sessionRequest = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    getAdminSession(controller.signal).then(({ authenticated }) => {
      if (!controller.signal.aborted) setAuthenticated(authenticated);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setAuthenticated(false);
      toast.add({ type: 'error', title: t('sessionFailed') });
    });
    return () => controller.abort();
  }, [t]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sessionRequest.current) return;
    sessionRequest.current = true;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await adminRequest('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: data.get('username'), password: data.get('password') }),
      });
      setAuthenticated(true);
    } catch (caught) {
      toast.add({
        type: 'error',
        title: auth('loginFailed'),
        description: caught instanceof AdminRequestError && caught.status === 429
          ? auth('rateLimited') : caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      sessionRequest.current = false;
      setBusy(false);
    }
  }

  function logout() {
    // Let the shared navigation guard confirm before ending the session.
    router.replace(`${pathname}?signoutTo=${encodeURIComponent(`/${locale}`)}`);
  }

  if (authenticated === null) {
    return <div className="grid min-h-screen place-items-center"><AdminStatus kind="loading">{t('checkingAccess')}</AdminStatus></div>;
  }
  if (!authenticated) return <AdminLogin onSubmit={login} busy={busy} />;

  return (
    <section className="mx-auto min-h-screen max-w-7xl px-4 py-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <p className="text-sm font-medium text-brand-readable">{t('workspace')}</p>
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeSwitch />
          <Button variant="outline" onClick={logout} disabled={busy}>{busy ? <PendingLabel>{t('signingOut')}</PendingLabel> : <><LogOut /> {t('signOut')}</>}</Button>
        </div>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[11rem_minmax(0,1fr)]">
        <aside>
          <nav aria-label={t('workspace')} className="flex flex-wrap gap-2 lg:sticky lg:top-6 lg:flex-col">
            <Button variant={pathname.startsWith('/admin/account') ? 'secondary' : 'ghost'}
              nativeButton={false} className="justify-start lg:w-full"
              render={<Link href="/admin/account" aria-current={pathname === '/admin/account' ? 'page' : undefined} />}>
              <KeyRound /> {account('title')}
            </Button>
            <Button variant={pathname.startsWith(ordersPath) ? 'secondary' : 'ghost'}
              nativeButton={false} className="justify-start lg:w-full"
              render={<Link href={ordersPath} aria-current={pathname === ordersPath ? 'page' : undefined} />}>
              <ClipboardList /> {orders('title')}
            </Button>
            <Button
              variant={pathname === '/admin' || pathname.startsWith('/admin/products') ? 'secondary' : 'ghost'}
              nativeButton={false}
              className="justify-start lg:w-full"
              render={<Link href="/admin/products" aria-current={pathname === '/admin/products' ? 'page' : undefined} />}
            >
              <Package /> {product('products')}
            </Button>
            <Button nativeButton={false} variant={pathname.startsWith('/admin/categories') ? 'secondary' : 'ghost'} className="justify-start lg:w-full" render={<Link href="/admin/categories" />}>
              <Tag /> {t('categories')}
            </Button>
            <Button
              variant={pathname.startsWith(discountCodesPath) ? 'secondary' : 'ghost'}
              nativeButton={false}
              className="justify-start lg:w-full"
              render={<Link href={discountCodesPath} aria-current={pathname === discountCodesPath ? 'page' : undefined} />}
            >
              <Tag /> {discount('title')}
            </Button>
            <Button
              variant={pathname.startsWith(offersPath) ? 'secondary' : 'ghost'}
              nativeButton={false}
              className="justify-start lg:w-full"
              render={<Link href={offersPath} aria-current={pathname === offersPath ? 'page' : undefined} />}
            >
              <Boxes /> {offers('offers')}
            </Button>
            <Button
              variant={pathname.startsWith(deliveryPath) ? 'secondary' : 'ghost'}
              nativeButton={false}
              className="justify-start lg:w-full"
              render={<Link href={deliveryPath} aria-current={pathname === deliveryPath ? 'page' : undefined} />}
            >
              <Truck /> {delivery('title')}
            </Button>
          </nav>
        </aside>
        <div className="min-w-0"><AdminProductsProvider>{children}</AdminProductsProvider></div>
      </div>
    </section>
  );
}
