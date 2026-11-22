'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { PendingLabel } from './admin-status';
import { toast } from '@/components/ui/toast';
import { deleteAdminSession, getAdminSession } from './admin-api';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';

export function AdminNavigationGuard({ children }: { children: React.ReactNode }) {
  return <Suspense><NavigationGuard>{children}</NavigationGuard></Suspense>;
}

function NavigationGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations('admin.navigation');
  const common = useTranslations('admin.common');
  const search = useSearchParams();
  const requestedPath = search.get('signoutTo');
  const isAdmin = /^\/(?:en|ar)\/admin(?:\/|$)/.test(pathname);
  const locale = pathname.startsWith('/ar/') ? 'ar' : 'en';
  const adminPath = `/${locale}/admin`;
  const [checkedPath, setCheckedPath] = useState('');
  const [busy, setBusy] = useState(false);
  const signingOut = useRef(false);
  const destination = requestedPath?.startsWith('/') && !requestedPath.startsWith('//')
    && !requestedPath.includes('\\') ? requestedPath : null;

  useEffect(() => {
    if (isAdmin) return;
    const controller = new AbortController();
    getAdminSession(controller.signal)
      .then(({ authenticated }) => {
        if (controller.signal.aborted) return;
        if (authenticated) {
          window.location.replace(`${adminPath}?signoutTo=${encodeURIComponent(pathname + window.location.search)}`);
        } else {
          setCheckedPath(pathname);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          toast.add({ type: 'error', title: t('sessionFailed') });
          router.replace(adminPath);
        }
      });
    return () => controller.abort();
  }, [pathname, isAdmin, adminPath, router, t]);

  async function signOutAndContinue() {
    if (!destination || signingOut.current) return;
    signingOut.current = true;
    setBusy(true);
    try {
      await deleteAdminSession();
      window.location.assign(destination);
    } catch {
      toast.add({ type: 'error', title: t('signOutFailed') });
      signingOut.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      {(isAdmin || checkedPath === pathname) && children}
      <AlertDialog open={isAdmin && Boolean(destination)} onOpenChange={(open) => { if (!open && !busy) router.replace(pathname); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('leaveAdminTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('leaveAdminDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{common('cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={signOutAndContinue}>{busy ? <PendingLabel>{t('signingOut')}</PendingLabel> : t('signOut')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
