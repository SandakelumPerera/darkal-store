'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronRight, Grid2X2, Menu, Search, User } from 'lucide-react';
import { Link, useRouter } from '@/utils/i18n/routing';
import { categories } from '@/data/categories';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

export function MobileNavigation() {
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
            <p className="text-sm text-white/75">{t('welcomeDescription')}</p>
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
  const t = useTranslations('Header');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const term = query.trim();
  const matches =
    term.length >= 2
      ? Object.entries(categories).filter(([, category]) =>
          Object.values(category.name).some((name) =>
            name.toLocaleLowerCase().includes(term.toLocaleLowerCase()),
          ),
        )
      : [];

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
                  <Image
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
            router.push({ pathname: '/products', query: { search: term } });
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
                setQuery(event.target.value);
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
            <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-2xl border bg-popover p-3 text-popover-foreground shadow-xl">
              {term.length < 2 ? (
                <p
                  role="status"
                  className="py-3 text-center text-sm text-muted-foreground"
                >
                  {t('searchHint')}
                </p>
              ) : matches.length ? (
                <ul>
                  {matches.map(([slug, category]) => (
                    <li key={slug}>
                      <Link
                        href={{
                          pathname: '/products',
                          query: { category: slug },
                        }}
                        onClick={() => setSearchOpen(false)}
                        className="block rounded-lg px-3 py-3 text-sm hover:bg-muted"
                      >
                        {category.name[locale]}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p
                  role="status"
                  className="py-3 text-center text-sm text-muted-foreground"
                >
                  {t('noResults')}
                </p>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
