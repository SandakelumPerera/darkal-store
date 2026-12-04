'use client';

import { usePathname } from 'next/navigation';

import { Footer } from '@/components/shared/footer';
import { Header } from '@/components/shared/header';
import { AdminNavigationGuard } from '@/components/admin/admin-navigation-guard';
import { CartProvider } from '@/components/cart/cart-provider';
import { CartWidget } from '@/components/cart/cart-widget';
import { WhatsAppButton } from '@/components/shared/whatsapp-button';
import type { SiteConfig } from '@/config/site';

export function SiteShell({ children, contact, storeName, social }: { children: React.ReactNode; contact: SiteConfig['contact']; storeName: string; social: SiteConfig['social'] }) {
  const pathname = usePathname();
  const isAdmin = /^\/(?:en|ar)\/admin(?:\/|$)/.test(pathname);
  const isCheckout = /^\/(?:en|ar)\/(?:checkout|orders)(?:\/|$)/.test(pathname);

  if (isAdmin) return <AdminNavigationGuard><main className="min-h-screen">{children}</main></AdminNavigationGuard>;

  return (
    <AdminNavigationGuard><CartProvider><div className="flex min-h-screen flex-col">
      <Header storeName={storeName} />
      <main className="flex-1">{children}</main>
      <Footer storeName={storeName} contact={contact} social={social} />
      {!isCheckout && <><CartWidget /><WhatsAppButton number={contact.whatsapp} /></>}
    </div></CartProvider></AdminNavigationGuard>
  );
}
