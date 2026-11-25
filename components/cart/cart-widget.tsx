'use client';

import { ShoppingCart, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Link } from '@/utils/i18n/routing';
import { cartStore, cartUnitCount } from '@/lib/cart-store';
import { useCart } from './use-cart';
import { CartContent } from './cart-content';
import { CartSheetSubtotal } from './cart-sheet-subtotal';
import { CartNotices } from './cart-notices';
import { useCartQuote } from './cart-provider';

export function CartWidget() {
  const t = useTranslations('Cart');
  const locale = useLocale();
  const open = useCart((state) => state.open);
  const hydrated = useCart((state) => state.hydrated);
  const units = useCart((state) => cartUnitCount(state.items));
  const hasItems = hydrated && units > 0;
  const { loading } = useCartQuote();
  const close = () => cartStore.getState().setOpen(false);
  return (
    <Sheet
      open={open}
      onOpenChange={(value) => cartStore.getState().setOpen(value)}
    >
      <SheetTrigger
        render={
          <Button
            disabled={!hydrated}
            aria-label={t('open', { count: hydrated ? units : 0 })}
            className="fixed end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 size-14 rounded-full bg-brand text-white shadow-xl hover:bg-brand-hover sm:end-6 sm:bottom-6"
          />
        }
      >
        <ShoppingCart aria-hidden="true" className="size-6" />
        {hydrated && units > 0 && (
          <span
            aria-hidden="true"
            className="absolute -end-1 -top-1 min-w-6 rounded-full border bg-background px-1.5 py-1 text-xs font-bold text-brand-readable"
          >
            {units}
          </span>
        )}
      </SheetTrigger>
      <SheetContent
        side={locale === 'ar' ? 'left' : 'right'}
        showCloseButton={false}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        className="z-[70] h-dvh! w-full! gap-0 overflow-hidden sm:max-w-lg!"
      >
        <SheetHeader className="relative shrink-0 border-b p-4 pe-16">
          <SheetTitle className="text-xl font-bold">{t('title')}</SheetTitle>
          <SheetDescription className="sr-only">
            {t('description')}
          </SheetDescription>
          <SheetClose
            render={
              <Button
                variant="ghost"
                size="icon"
                className="absolute end-4 top-4 size-11"
                aria-label={t('close')}
              />
            }
          >
            <X aria-hidden="true" />
          </SheetClose>
        </SheetHeader>
        <CartContent />
        <SheetFooter className="shrink-0 gap-3 border-t bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {hasItems && <CartSheetSubtotal />}
          {hasItems && <CartNotices compact />}
          {hasItems &&
            (loading ? (
              <Button
                disabled
                aria-busy
                className="min-h-12 rounded-full bg-brand text-white hover:bg-brand-hover"
              >
                {t('viewCart')}
              </Button>
            ) : (
              <Link
                href="/cart"
                onClick={close}
                className={buttonVariants({
                  className:
                    'min-h-12 rounded-full bg-brand text-white hover:bg-brand-hover',
                })}
              >
                {t('viewCart')}
              </Link>
            ))}
          <Button
            type="button"
            variant="outline"
            className="min-h-9 rounded-full"
            onClick={close}
          >
            {t('continue')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
