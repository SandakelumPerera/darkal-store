'use client';

import { usePathname } from 'next/navigation';

import { Footer } from '@/components/shared/footer';
import { Header } from '@/components/shared/header';
import { AdminNavigationGuard } from '@/components/admin/admin-navigation-guard';

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = /^\/(?:en|ar)\/admin(?:\/|$)/.test(pathname);

  if (isAdmin) return <AdminNavigationGuard><main className="min-h-screen">{children}</main></AdminNavigationGuard>;

  return (
    <AdminNavigationGuard><div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div></AdminNavigationGuard>
  );
}
