# Route metadata audit

Audit date: 2026-12-06. Framework: Next.js 16.4.5, with Cache Components and
Partial Prefetching enabled. All 30 page patterns and three layouts were inspected.
Both supported locales are enumerated by the existing locale layout's
`generateStaticParams`: 60 localized page-pattern combinations.

## Shared fix and safety limits

All locale-only metadata now uses `lib/page-metadata.ts`. Its explicit
`use cache` boundary awaits the promise params and uses `cacheLife('max')` for
bundled translations and deployment configuration. It uses next-intl's
`createTranslator` with explicit locale/messages, so metadata has no dependency
on the request configuration, `getLocale`, `getTranslations`, headers or cookies.
This replaces repeated request-aware translation work in metadata functions.
It does not establish that each previous function independently failed; the
production build is the framework validation of the resulting tree.

The root fallback is a static metadata export because it has no locale or
request dependency. Localized order/admin titles are generic translations only;
their noindex/nofollow directives remain. No order/customer/session data is read
or cached. No database query was added to metadata. No page UI or business data
fetching was changed in this phase.

The existing cached locale layout still passes its children through as an opaque
slot. Its client translation provider now receives an explicit locale. This is
a shared locale shell, not a cache of the rendered customer page supplied through
that slot. Existing locale validation and `setRequestLocale` remain in place.

## Complete page inventory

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
| All localized routes | Shared metadata depended on the request-aware next-intl server translation path, despite using deployment/bundled content only. | A single explicit-locale, bundled-message cache helper now owns this work. Params remain asynchronous and are awaited inside its cache boundary. |
| About, Terms, Privacy, Contact, Checkout, Offers | Repeated per-page translation/configuration logic made fixes inconsistent across metadata functions. | Delegate to the shared helper; preserve current titles, descriptions, branding and checkout robots policy. |
| All admin routes | English-only shared admin title. | Generic bilingual title from bundled messages; robots policy unchanged. |
| Order confirmation | English-only generic order title. | Generic bilingual title; no order/reference content added to metadata. |
| Framework fallback routes and root inheritance | Root used a synchronous generator for deployment-only constants. | Static `metadata` export; no request dependency introduced. |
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
build-failing page patterns remain. No build retry, new dependency or unit test
was needed. The initial failing state was not built before edits, so there is no
claim that every changed metadata function independently reproduced an error.

Source coverage is all 60 localized page-pattern combinations above. The build
checks prerendering for the generated locales and the runtime shells of
unenumerated IDs. It is not an HTTP/browser check of every database product,
offer, order reference or authenticated admin state. Those live records were
not enumerated at build time, and no private data was accessed for verification.

References:

- [Next.js: Cache Components metadata](https://nextjs.org/docs/messages/blocking-prerender-metadata-dynamic)
- [Next.js: runtime params in metadata](https://nextjs.org/docs/messages/blocking-prerender-metadata-runtime)
- [Next.js: cached components and opaque children](https://nextjs.org/docs/app/api-reference/directives/use-cache)
- [next-intl: request configuration and explicit locales](https://next-intl.dev/docs/usage/configuration)
