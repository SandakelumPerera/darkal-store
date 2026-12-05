# Route metadata audit

Audit date: 2026-12-06. Framework: Next.js 16.4.5, with Cache Components and
Partial Prefetching enabled. All 30 page patterns and their shared layouts were inspected.
Both supported locales are enumerated by the existing locale layout's
`generateStaticParams`: 60 localized page-pattern combinations.

## Shared fix and safety limits

The reported `/[locale]/products` error came from inherited metadata: the shared
helper awaited ordinary `params` to obtain the locale. With Partial Prefetching,
ordinary params are URL data even when `generateStaticParams` enumerates their
values. They cannot be resolved by the shared app shell. Wrapping that promise
in `use cache` did not remove its URL dependency. The previous successful build
therefore did not establish that client navigation validation was clean.

All locale-only metadata still uses `lib/page-metadata.ts`, but now reads
`locale()` from `next/root-params` instead of accepting ordinary params. To make
locale a root parameter, the document root is now `app/[locale]/layout.tsx`;
the previous outer `app/layout.tsx` was relocated to `app/document.tsx`, a plain
wrapper preserving its fonts, theme, tooltip and toast providers. The root
layout's existing `generateStaticParams` still supplies both `en` and `ar`.
Root parameters are known for each prefetched shell independently of ordinary
URL params. No cache directive is needed for the metadata helper's bundled
translations and deployment configuration, so its unsuccessful promise cache
was removed. Its next-intl `createTranslator` continues to use explicit bundled
messages, without cookies, headers or request-context locale lookup.

The framework not-found fallback remains static. Localized order/admin titles are generic translations only;
their noindex/nofollow directives remain. No order/customer/session data is read
or cached. No database query was added to metadata. No page UI or business data
fetching was changed in this phase.

The existing cached locale layout still passes its children through as an opaque
slot. Its client translation provider now receives an explicit locale. This is
a shared locale shell, not a cache of the rendered customer page supplied through
that slot. Existing locale validation and `setRequestLocale` remain in place.

## Complete page inventory

Classification: every application metadata source below is **locale-dependent**,
using only bundled content and store configuration. The favicon and framework
fallback are **static**. There are no existing **cacheable dynamic** product
metadata queries or **genuinely request-dependent** metadata functions. Product
and offer details currently inherit store metadata; no product-specific title or
description function existed to preserve. Their live page data remains live;
no product metadata cache, invalidation gap, or customer cache was introduced.

Every row includes both route prefixes explicitly. `Store` means inherited from
the locale layout; `Admin` means inherited from the admin layout. Both ultimately
use the shared metadata helper. Descriptions inherit from the locale layout where
a row does not override them.

| English route | Arabic route | Metadata source | Rendering/data inspection |
| --- | --- | --- | --- |
| `/en` | `/ar` | Store | Existing separate Suspense boundaries for live offers and featured products. |
| `/en/about` | `/ar/about` | Page → helper `about` | Locale-only title/description; page sets request locale. |
| `/en/cart` | `/ar/cart` | Store | Locale-only server heading; cart state/quotation lives on client. |
| `/en/checkout` | `/ar/checkout` | Page → helper `checkout` | Locale-only metadata, noindex/nofollow; live delivery configuration inside existing Suspense. |
| `/en/contact` | `/ar/contact` | Page → helper `contact` | Locale-only metadata; contact configuration, no metadata network request. |
| `/en/offers` | `/ar/offers` | Page → helper `offers` | Live offer reads in body; covered by locale loading boundary. |
| `/en/offers/[id]` | `/ar/offers/[id]` | Store | Live offer lookup in body; covered by locale loading boundary. No detail metadata function existed. |
| `/en/orders/[reference]` | `/ar/orders/[reference]` | Page → helper `order` | Generic localized title, noindex/nofollow; reference consumed below existing Suspense, customer data fetched by guarded client API. |
| `/en/privacy` | `/ar/privacy` | Page → helper `privacy` | Locale-only legal metadata; page sets request locale. |
| `/en/products` | `/ar/products` | Store | Body awaits searchParams for live price/filter aggregation; locale loading boundary. |
| `/en/products/[id]` | `/ar/products/[id]` | Store | Existing live product lookup and redirect retained. |
| `/en/[category]/[product]` | `/ar/[category]/[product]` | Store | Existing live product body retained. No database-backed metadata existed. |
| `/en/terms` | `/ar/terms` | Page → helper `terms` | Locale-only legal metadata; page sets request locale. |
| `/en/admin` | `/ar/admin` | Admin | Client workspace/session authentication retained. |
| `/en/admin/account` | `/ar/admin/account` | Admin | Client password form; no metadata access to account data. |
| `/en/admin/delivery` | `/ar/admin/delivery` | Admin | Client city list; no metadata data query. |
| `/en/admin/delivery/new` | `/ar/admin/delivery/new` | Admin | Client city form. |
| `/en/admin/delivery/settings` | `/ar/admin/delivery/settings` | Admin | Client settings editor. |
| `/en/admin/delivery/[id]/edit` | `/ar/admin/delivery/[id]/edit` | Admin | ID awaited below existing Suspense. |
| `/en/admin/discount-codes` | `/ar/admin/discount-codes` | Admin | Client discount-code list. |
| `/en/admin/discount-codes/new` | `/ar/admin/discount-codes/new` | Admin | Client discount-code editor. |
| `/en/admin/discount-codes/[id]/edit` | `/ar/admin/discount-codes/[id]/edit` | Admin | ID awaited below existing Suspense. |
| `/en/admin/offers` | `/ar/admin/offers` | Admin | Client offer list. |
| `/en/admin/offers/new` | `/ar/admin/offers/new` | Admin | Client offer editor. |
| `/en/admin/offers/[id]/edit` | `/ar/admin/offers/[id]/edit` | Admin | ID awaited below existing Suspense. |
| `/en/admin/orders` | `/ar/admin/orders` | Admin | Client order list; no metadata access to orders. |
| `/en/admin/orders/[reference]` | `/ar/admin/orders/[reference]` | Admin | Reference awaited below existing Suspense; no order metadata read. |
| `/en/admin/products` | `/ar/admin/products` | Admin | Client product list. |
| `/en/admin/products/new` | `/ar/admin/products/new` | Admin | Client product editor. |
| `/en/admin/products/[id]/edit` | `/ar/admin/products/[id]/edit` | Admin | ID awaited below existing Suspense. |

## Metadata and rendering findings

| Affected routes | Finding / cause | Resolution |
| --- | --- | --- |
| All localized routes, including Products through inheritance | Shared helper read the ordinary params promise. This remains URL data during app-shell prefetch even inside `use cache`; locale was below the old root layout. | Make the locale layout the document root and use its `next/root-params` locale getter in the shared helper. Metadata exports no longer consume ordinary params or searchParams. Page params remain asynchronous and unchanged. |
| About, Terms, Privacy, Contact, Checkout, Offers | Repeated per-page translation/configuration logic made fixes inconsistent across metadata functions. | Delegate to the shared helper; preserve current titles, descriptions, branding and checkout robots policy. |
| All admin routes | English-only shared admin title. | Generic bilingual title from bundled messages; robots policy unchanged. |
| Order confirmation | English-only generic order title. | Generic bilingual title; no order/reference content added to metadata. |
| Framework fallback routes and root inheritance | The old outer root layout prevented locale from being a root parameter. | Relocate its document/providers into a plain wrapper, called by the localized root layout. Framework not-found stays static; locale metadata stays accurate. |
| All pages | No `generateViewport`, viewport helper, Open Graph, canonical, alternate, sitemap or robots module was found; only `app/favicon.ico` exists as file metadata. | No existing SEO fields removed or invented. |
| Dynamic product and offer details | These routes inherited store metadata before this audit; no genuine dynamic detail metadata existed. | Inheritance and live body rendering preserved. Product-specific SEO remains a separate feature, not an extra database read added by this fix. |
| Live public pages | Existing `connection()` calls mark genuine per-request data, not a metadata workaround. Existing locale `loading.tsx` supplies a parent Suspense boundary. | No new `connection()`, force-dynamic, global config workaround, or page boundary added. |
| Admin edit and order pages | Runtime IDs/references already awaited inside Suspense. Client workspace/authentication performs runtime requests separately. | Boundaries and authentication retained; no private shared caching added. |

## Verification

One `npm run build` completed successfully on Next.js 16.4.5 (Turbopack), exit
code 0. Compilation, TypeScript, collection of page data, generation of all
109 entries, and final optimization passed. The build listed all 30 page patterns
with both `/en` and `/ar` variants, including nested product, offer, order and
admin patterns. All localized page shells were classified as partially
prerendered; the framework not-found fallback was static. This is consistent with
the shared shell's existing URL-dependent client navigation guard and Suspense
boundaries, not a newly forced dynamic policy.

No blocking metadata, dynamic-metadata prerender, uncached-data-outside-Suspense,
or runtime-data prerender errors remained in the production build. No unresolved
build-failing page patterns remain. Exactly one production build was run for this
root-parameter fix. No dependency was added and no rendering validation was
disabled. Existing `instant = false` settings were not expanded.

Two focused regression tests passed in one quiet invocation of
`tests/metadata-prerender.test.mjs`: metadata remains bilingual across locale
changes and private robots directives remain intact; all nine metadata exports
work with a throwing proxy in place of ordinary URL props. This directly guards
the prefetch case that a production build alone missed.

Direct RSC app-shell prefetch requests to the existing development server returned
HTTP 200 with no RSC error records or metadata-blocking messages for Products,
Offers, About, Contact, Terms, Privacy and Checkout in both locales (14 requests).
Ordinary HTML requests also verified the actual localized About titles:
`About Us | Darkal Store` for English and `من نحن | Darkal Store` for Arabic,
both HTTP 200 without metadata-blocking messages.
The browser automation host was unavailable, so these are HTTP protocol checks,
not a claim of clicking through a browser session.

Source coverage is all 60 localized page-pattern combinations above. The build
checks prerendering for the generated locales and the runtime shells of
unenumerated IDs. It is not an HTTP/browser check of every database product,
offer, order reference or authenticated admin state. Those live records were
not enumerated at build time, and no private data was accessed for verification.

References:

- [Next.js: Cache Components metadata](https://nextjs.org/docs/messages/blocking-prerender-metadata-dynamic)
- [Next.js: runtime params in metadata](https://nextjs.org/docs/messages/blocking-prerender-metadata-runtime)
- [Next.js: root parameters](https://nextjs.org/docs/app/api-reference/functions/next-root-params)
- [Next.js: URL data and partial prefetching](https://nextjs.org/docs/app/guides/optimizing-prefetching)
- [Next.js: cached components and opaque children](https://nextjs.org/docs/app/api-reference/directives/use-cache)
- [next-intl: request configuration and explicit locales](https://next-intl.dev/docs/usage/configuration)
