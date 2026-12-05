'use client';

import { useState } from 'react';
import Image from 'next/image';
import { CategoryImage } from '@/components/shared/category-image';
import { useLocale, useTranslations } from 'next-intl';
import {
  ArrowRight,
  ChevronRight,
  Grid2X2,
  Menu,
  Package,
  Search,
  Tags,
  User,
} from 'lucide-react';
import { Link, useRouter } from '@/utils/i18n/routing';
import { useCategories } from '@/components/shared/category-provider';
import { Button } from '@/components/ui/button';
import { OptionPrice } from '@/components/products/option-price';
import { useProductSearch } from './use-product-search';
import { formatPrice } from '@/utils/money';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

export function MobileNavigation({ storeName }: { storeName: string }) {
  const t = useTranslations('Header');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={t('openMenu')}
          />
        }
      >
        <Menu />
      </SheetTrigger>
      <SheetContent
        side="left"
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        className="w-[min(88vw,360px)]! gap-0 overflow-hidden rounded-e-3xl border-0 bg-background [&>[data-slot=sheet-close]]:top-8 [&>[data-slot=sheet-close]]:rounded-full [&>[data-slot=sheet-close]]:bg-black/15 [&>[data-slot=sheet-close]]:text-white [&>[data-slot=sheet-close]]:hover:bg-black/25"
      >
        <SheetHeader className="gap-5 bg-[#6b1d42] px-5 pb-7 pt-8 text-white">
          <div className="flex size-16 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
            <User className="size-8" strokeWidth={1.5} />
          </div>
          <div className="space-y-1">
            <SheetTitle className="text-xl font-bold text-white">
              {t('welcome')}
            </SheetTitle>
            <p className="text-sm text-white/75">{t('welcomeDescription', { storeName })}</p>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <nav aria-label={t('navigation')} className="px-5 py-6">
            <h2 className="mb-3 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {t('navigation')}
            </h2>
            {(
              [
                ['home', '/'],
                ['products', '/products'],
                ['offers', '/offers'],
                ['about', '/about'],
                ['contact', '/contact'],
              ] as const
            ).map(([key, href]) => (
              <Link
                key={key}
                href={href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-3 rounded-lg px-3 py-4 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {t(key)}
                <ChevronRight className="size-4 shrink-0 rtl:rotate-180" />
              </Link>
            ))}
          </nav>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function NavigationTools() {
  const categories = useCategories();
  const t = useTranslations('Header');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const {
    query,
    updateQuery,
    term,
    matches,
    exactCategory,
    products,
    searching,
  } = useProductSearch();

  return (
    <div className="border-t border-border/60">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-6">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <Button className="bg-brand-readable text-background hover:bg-brand-readable/90" />
            }
          >
            <Grid2X2 />
            {t('exploreProducts')}
          </SheetTrigger>
          <SheetContent side="right" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            <SheetHeader className="border-b bg-brand-soft py-6 pe-14 ps-6 dark:bg-muted/40">
              <SheetTitle className="text-xl font-bold tracking-tight text-brand-readable">
                {t('exploreProducts')}
              </SheetTitle>
              <p className="text-sm text-muted-foreground">{t('categories')}</p>
            </SheetHeader>
            <nav
              aria-label={t('categories')}
              className="min-h-0 flex-1 overflow-y-auto"
            >
              {Object.entries(categories).map(([slug, category]) => (
                <Link
                  key={slug}
                  href={{ pathname: '/products', query: { category: slug } }}
                  onClick={() => setOpen(false)}
                  className="group relative isolate block overflow-hidden rounded-md px-6 py-4 font-medium transition-colors duration-300 hover:text-white focus-visible:text-white"
                >
                  <CategoryImage
                    src={category.image}
                    alt=""
                    fill
                    sizes="384px"
                    className="-z-20 object-cover opacity-0 transition-[opacity,transform] duration-300 group-hover:scale-105 group-hover:opacity-100 group-focus-visible:scale-105 group-focus-visible:opacity-100 motion-reduce:transition-none"
                  />
                  <span className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-[#6b1d42]/75 to-black/35 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none rtl:bg-gradient-to-l" />
                  <span className="relative z-10 drop-shadow-sm">
                    {category.name[locale]}
                  </span>
                </Link>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
        <form
          role="search"
          className="relative w-full sm:ms-auto sm:max-w-xl"
          onSubmit={(event) => {
            event.preventDefault();
            if (term.length < 2) return;
            setSearchOpen(false);
            router.push({
              pathname: '/products',
              query: exactCategory
                ? { category: exactCategory }
                : { search: term },
            });
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setSearchOpen(false);
          }}
        >
          <div className="flex items-center rounded-full border bg-muted/30 ps-5 pe-2 focus-within:ring-2 focus-within:ring-ring/50">
            <input
              type="search"
              aria-label={t('searchPlaceholder')}
              placeholder={t('searchPlaceholder')}
              value={query}
              onChange={(event) => {
                updateQuery(event.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setSearchOpen(false);
              }}
              className="h-11 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label={t('search')}
            >
              <Search className="text-muted-foreground" />
            </Button>
          </div>
          {searchOpen && (
            <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-xl">
              {term.length < 2 ? (
                <p
                  role="status"
                  className="py-3 text-center text-sm text-muted-foreground"
                >
                  {t('searchHint')}
                </p>
              ) : (
                <>
                  <div className="max-h-[min(65vh,32rem)] overflow-y-auto p-4">
                    {matches.length > 0 && (
                      <section aria-labelledby="search-categories-heading">
                        <h2
                          id="search-categories-heading"
                          className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground"
                        >
                          {t('searchCategories')}
                        </h2>
                        <ul className="space-y-1">
                          {matches.map(([slug, category]) => (
                            <li key={slug}>
                              <Link
                                href={{
                                  pathname: '/products',
                                  query: { category: slug },
                                }}
                                onClick={() => setSearchOpen(false)}
                                className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-semibold text-brand-readable hover:bg-muted"
                              >
                                <Tags className="size-4 shrink-0 text-muted-foreground" />
                                {category.name[locale]}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    {(products.length > 0 || searching) && (
                      <section
                        aria-labelledby="search-products-heading"
                        className={matches.length ? 'mt-4' : ''}
                      >
                        <h2
                          id="search-products-heading"
                          className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground"
                        >
                          {t('searchProducts')}
                        </h2>
                        {searching && products.length === 0 ? (
                          <p className="py-3 text-sm text-muted-foreground">
                            {t('searching')}
                          </p>
                        ) : (
                          <ul className="space-y-1">
                            {products.map((product) => (
                              <li key={product.id}>
                                <Link
                                  href={product.path}
                                  onClick={() => setSearchOpen(false)}
                                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-muted"
                                >
                                  <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
                                    {product.image ? (
                                      <Image
                                        unoptimized
                                        src={product.image}
                                        alt=""
                                        fill
                                        sizes="48px"
                                        className="object-cover"
                                      />
                                    ) : (
                                      <Package className="size-5" />
                                    )}
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-semibold text-brand-readable">
                                      {product.name[locale]}
                                    </span>
                                    <span className="mt-0.5 block text-xs text-muted-foreground">
                                      {product.pricing ? (
                                        <OptionPrice
                                          price={product.pricing}
                                          locale={locale}
                                        />
                                      ) : (
                                        formatPrice(product.priceMinor, locale)
                                      )}
                                    </span>
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>
                    )}
                    {!searching &&
                      matches.length === 0 &&
                      products.length === 0 && (
                        <p
                          role="status"
                          className="py-5 text-center text-sm text-muted-foreground"
                        >
                          {t('noResults')}
                        </p>
                      )}
                  </div>
                  <Link
                    href={{
                      pathname: '/products',
                      query: exactCategory
                        ? { category: exactCategory }
                        : { search: term },
                    }}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-center gap-2 border-t bg-muted/40 px-4 py-4 text-sm font-semibold text-brand-readable hover:bg-muted"
                  >
                    {t('viewAllResults', { query: term })}
                    <ArrowRight className="size-4 rtl:rotate-180" />
                  </Link>
                </>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
