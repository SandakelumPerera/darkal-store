'use client';

import { usePathname } from 'next/navigation';

import { Footer } from '@/components/shared/footer';
import { Header } from '@/components/shared/header';
import { AdminNavigationGuard } from '@/components/admin/admin-navigation-guard';
import { CartProvider } from '@/components/cart/cart-provider';
import { CartWidget } from '@/components/cart/cart-widget';

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = /^\/(?:en|ar)\/admin(?:\/|$)/.test(pathname);
  const isCheckout = /^\/(?:en|ar)\/(?:checkout|orders)(?:\/|$)/.test(pathname);

  if (isAdmin) return <AdminNavigationGuard><main className="min-h-screen">{children}</main></AdminNavigationGuard>;

  return (
    <AdminNavigationGuard><CartProvider><div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      {!isCheckout && <CartWidget />}
    </div></CartProvider></AdminNavigationGuard>
  );
}
