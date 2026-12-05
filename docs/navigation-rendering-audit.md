# Navigation, rendering and metadata audit

Follow-up: [the route metadata audit](./route-metadata-audit.md) supersedes the
metadata implementation and production-build status below. Its single production
build passed for both locales after the shared metadata helper was introduced.

Audited 2026-12-06. Scope: source inspection and one targeted quiet lint check;
no production build, browser timing, or live database profiling. Findings below
describe confirmed code paths, not measured latency improvements.

## Configuration and rendering

- `package.json` pins Next.js and its ESLint config to 16.4.5. `next.config.ts`
  enables `cacheComponents` and `partialPrefetching`. These settings were preserved.
  Partial prefetching fetches reusable route shells by default; it does not imply
  that every live database result is fetched before a click.
- Locale params remain promises and are awaited. The locale layout enumerates
  English and Arabic with `generateStaticParams`, validates the locale, and calls
  `setRequestLocale`. Message loading now also receives the explicit locale.
- Existing `instant = false` exports in the locale layout and homepage were
  retained. They opt those segments out of instant-navigation validation, not
  into a cache policy. Removing them requires reviewing the shared session gate
  and locale shell in a runtime navigation test.
- Live catalog, product, offer and checkout configuration reads use
  `connection()`. They are genuinely fresh data in this phase. No `force-dynamic`,
  no-store override, or replacement of Cache Components was introduced.

## Confirmed problems and fixes

1. The homepage awaited `getOffers()` before returning its tree, delaying its
   hero and preventing the featured-products read from starting until offers
   finished. Offers and featured products now render under independent Suspense
   boundaries using the existing translated loader. The static sections can be
   produced without either database read. The shared session gate below still
   limits when visitors can see that output.
2. About, Terms and Privacy metadata awaited translation work without an explicit
   Cache Components boundary. Their data depends only on the locale, bundled
   translations and store configuration. Their metadata functions now use
   `use cache`, retaining `await params` and explicit translation locales.
   This addresses the source pattern behind blocking metadata validation;
   framework prerender validation has not been run in this phase.
3. Contact, Checkout and Offers metadata was English-only; the inherited store
   description was also English on Arabic routes. These now use existing
   translated titles/descriptions and locale-only cached metadata functions.
   The default store description has matching new English/Arabic messages.
   Checkout's noindex/nofollow, order privacy metadata, admin metadata, and root
   fallback metadata are preserved. No session, order lookup, cookie, request
   header or query-string value was added to metadata caches.
4. Homepage category cards pointed at `/[locale]/shop`, which has no page.
   They now point at `/[locale]/products` with the same category query.
5. Product cards pointed at `/[locale]/products/[id]`. That route loads the
   storefront catalog to find an ID and redirects to the category/slug route,
   which loads the catalog again. Cards now use their existing category and slug
   directly, removing that redirect and its catalog read for those clicks.
   The ID route remains available for old URLs and offer items whose `Product`
   records do not carry canonical path fields.

## Remaining bottlenecks and caching opportunities (not implemented)

| Evidence | Impact and next step |
| --- | --- |
| `components/admin/admin-navigation-guard.tsx` calls `getAdminSession` on public pathname changes and hides children until `checkedPath` matches. It wraps the entire public shell, under a Suspense boundary without a visible fallback. | A session network round trip and client hydration can hide header, footer, page and route loader even when server content is ready. Review a server-established session state or a narrower guard while preserving the admin sign-out interlock. This was deliberately left intact. |
| `proxy.ts` also checks the admin cookie signature for public routes; `app/api/admin/session` validates the session separately. | Overlapping checks exist, but they serve different trust/UX purposes. Proxy signature validation does not read MongoDB and returns early for missing/invalid cookies; do not label it a database bottleneck. Preserve auth checks until a replacement is validated. |
| Both product detail routes read the full visible catalog and find one product in memory. | Direct canonical links remove one read on card clicks but the final detail route still loads all products. Add targeted ID/slug queries with unchanged visibility and pricing rules in a later phase. |
| `data/offers.ts` reads bundle offers then their referenced products. Homepage featured products can overlap those records. | These are separate queries with different semantics, not proof of identical duplicate requests. Consider request-scoped deduplication or batched reads before persistent caching. |
| `lib/mongodb.ts` caches the connection and in-flight connection promise. Storefront/offer reads have no shared result cache. | Connection reuse already exists. Mongoose reads do not gain fetch memoization automatically. Consider request-scoped React `cache` for identical reads, then a bounded `use cache` policy only with admin invalidation and promotion-expiry rules. No broad data cache was added. |
| `CartProvider` stays mounted on checkout and orders; checkout maintains a separate fulfillment quote controller. Both can refresh on mount, focus and a minute interval. | Requests may overlap for nonempty carts, but fulfillment quotes contain extra data and are not interchangeable with cart quotes. Consider suppressing redundant background refreshes after tracing both consumers; retain authoritative price validation. Empty carts make no quote request. |
| Search uses one `useProductSearch` hook in navigation, a two-character minimum, 250 ms debounce, and abort cleanup. | No duplicate search consumer or unconditional initial search request was found. Repeated identical searches could use bounded client/request caching later. |
| `SiteShell` is a client module importing Header, Footer, cart widgets and the admin navigation guard. The locale provider supplies the entire message bundle. | Static shell components join the client graph, and all translations are serialized. Split server/client boundaries and scope translation messages later, after measuring bundle/hydration cost. No bundle size or hydration duration was measured. |
| `/products` waits for a price/filter aggregation that calculates effective options and facets for items, totals and price bounds. | It is one aggregation, not three separate API requests. Profile indexes and the aggregation before choosing a cache. Price validity and availability must remain authoritative. |

## Navigation and loading review

- Header/footer/navigation use the locale-aware `Link` wrapper from
  `utils/i18n/routing.ts`. Other storefront links use `next/link` with explicit
  locale prefixes. Both preserve Next navigation. No `prefetch={false}` was found
  in the component audit, and no custom navigation timer was found.
- Default prefetching is preserved. Forcing full prefetching for every product
  would add live data work; measure targeted links first. Language switching uses
  a real React transition and preserves query parameters, with no timed delay.
- `app/[locale]/loading.tsx` already provides a translated route fallback. Its
  boundary covers pages beneath the layout, not the parent layout's awaits or
  the public client session gate. The new homepage boundaries isolate independent
  live sections; checkout already isolates its server delivery configuration.
- Client loaders remain appropriate for search, cart quotes, checkout submission
  and admin mutations. Existing timers are debounce, carousel autoplay,
  discount-expiry or quote refresh mechanisms. No minimum loader duration or
  artificial route sleep was found; these timers were preserved.

## Development versus production and validation

`next dev` compiles routes on demand and includes development validation and
instrumentation. First-visit compilation time cannot establish a production
navigation regression. Production prefetch behavior must be evaluated with a
production server; this audit did not run a build or claim production timings.
The session gate, sequential homepage reads, redirect/catalog reads and broad
detail queries are code-level costs that exist independently of dev compilation.

Validation: one ESLint invocation with `--quiet` against all ten modified TSX
files. No unit tests or dependencies added. No full test suite or production
build run. Lint does not establish successful Next prerendering or browser UX;
follow up with locale navigation/metadata checks on a running production preview.

Framework references used for the fix:

- [Next.js: cached metadata and promise params](https://nextjs.org/docs/messages/blocking-prerender-metadata-dynamic)
- [Next.js: per-param metadata and generateStaticParams](https://nextjs.org/docs/messages/blocking-prerender-metadata-runtime)
- [Next.js: partial prefetching](https://nextjs.org/docs/app/api-reference/config/next-config-js/partialPrefetching)
- [next-intl: locale params in metadata](https://next-intl.dev/docs/routing/setup)
