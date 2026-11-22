'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { LogOut, Package } from 'lucide-react';
import { LanguageSwitcher } from '@/components/shared/language-switcher';
import { ThemeSwitch } from '@/components/shared/theme-switch';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { Link, usePathname, useRouter } from '@/utils/i18n/routing';
import { adminRequest, deleteAdminSession, getAdminSession } from './admin-api';
import { AdminLogin } from './admin-login';
import { AdminProductsProvider } from './products/admin-products-provider';

export function AdminWorkspace({ children }: { children: React.ReactNode }) {
  const t = useTranslations('admin');
  const router = useRouter();
  const pathname = usePathname();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getAdminSession(controller.signal).then(({ authenticated }) => {
      if (!controller.signal.aborted) setAuthenticated(authenticated);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setAuthenticated(false);
      toast.add({ type: 'error', title: t('loadFailed') });
    });
    return () => controller.abort();
  }, [t]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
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
        title: t('loginFailed'),
        description: caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try {
      await deleteAdminSession();
      setAuthenticated(false);
      router.replace('/admin');
    } catch {
      toast.add({ type: 'error', title: t('signOutFailed') });
    } finally {
      setBusy(false);
    }
  }

  if (authenticated === null) {
    return <div className="grid min-h-screen place-items-center text-muted-foreground">{t('checkingAccess')}</div>;
  }
  if (!authenticated) return <AdminLogin onSubmit={login} busy={busy} />;

  return (
    <section className="mx-auto min-h-screen max-w-7xl px-4 py-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <p className="text-sm font-medium text-brand-readable">{t('workspace')}</p>
        <div className="flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeSwitch />
          <Button variant="outline" onClick={logout} disabled={busy}><LogOut /> {t('signOut')}</Button>
        </div>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[11rem_minmax(0,1fr)]">
        <aside>
          <nav aria-label={t('workspace')} className="lg:sticky lg:top-6">
            <Button
              variant="secondary"
              nativeButton={false}
              className="justify-start lg:w-full"
              render={<Link href="/admin/products" aria-current={pathname === '/admin/products' ? 'page' : undefined} />}
            >
              <Package /> {t('products')}
            </Button>
          </nav>
        </aside>
        <div className="min-w-0"><AdminProductsProvider>{children}</AdminProductsProvider></div>
      </div>
    </section>
  );
}