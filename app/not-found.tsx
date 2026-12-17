import Link from 'next/link';
import { ArrowLeft, Compass, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Document from './document';

export default function GlobalNotFound() {
  return (
    <Document locale="en">
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-muted/30 px-4 py-16 sm:px-6 dark:bg-background">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-brand/10 to-transparent dark:from-brand/20"
        />

        <div className="relative mx-auto w-full max-w-xl rounded-2xl border bg-card p-8 text-center shadow-sm sm:p-12">
          <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-brand-soft text-brand dark:bg-brand/25 dark:text-brand-readable">
            <Compass className="size-8" aria-hidden="true" />
          </div>

          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-readable">
            Error 404
          </p>

          <p
            aria-hidden="true"
            className="mt-2 font-garamond text-6xl font-bold leading-none tracking-tight text-brand sm:text-7xl dark:text-brand-readable"
          >
            404
          </p>

          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Page not found
          </h1>

          <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground sm:text-base">
            We couldn&apos;t find the page you&apos;re looking for. It may have been moved, renamed, or is no longer available.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              nativeButton={false}
              render={<Link href="/en" />}
              className="w-full rounded-full bg-brand px-6 text-white hover:bg-brand-hover sm:w-auto"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to Home
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/en/products" />}
              className="w-full rounded-full px-6 text-brand-readable sm:w-auto"
            >
              <ShoppingBag className="size-4" aria-hidden="true" />
              Browse Products
            </Button>
          </div>

          <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
            Need help finding something?{' '}
            <Link
              href="/en/contact"
              className="font-medium text-brand-readable underline underline-offset-4 hover:opacity-80"
            >
              Contact us
            </Link>
          </p>
        </div>
      </main>
    </Document>
  );
}
