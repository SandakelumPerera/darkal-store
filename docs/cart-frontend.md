# Phase 2 — storefront cart

## Files and responsibilities

- `lib/cart-store.ts`: testable vanilla Zustand store, selection identity, limits,
  persistence, hydration, and nonpersistent display metadata.
- `lib/cart-quote-client.ts`: HTTP communication with `POST /api/cart/quote`.
- `lib/cart-quote-controller.ts`: testable debounce/cancellation/request sequencing.
- `components/cart/use-cart.ts`, `cart-provider.tsx`: React subscriptions, one
  shared quote lifecycle per storefront, hydration, focus/visibility refresh,
  60-second refresh while visible, and option/bundle discount-expiry refresh.
- `components/cart/add-to-cart-button.tsx`: reusable product and bundle add action.
- `components/cart/cart-quantity.tsx`, `cart-item.tsx`: shared quantity and line UI.
- `components/cart/cart-discount.tsx`, `cart-summary.tsx`: one code field and
  server-returned merchandise amounts.
- `components/cart/cart-content.tsx`, `cart-widget.tsx`: shared states/content,
  floating unit badge, responsive Base UI Sheet, and localized cart navigation.
- `app/[locale]/cart/page.tsx`: full cart page.
- Updated storefront shell, product listing/detail, and offer-card entry points.
- `messages/en.json`, `messages/ar.json`: matching cart labels and error messages.
- Quote DTO/data/line pricing modules have a narrow additive presentation extension:
  selected product/offer names and images, and bundle component names.
  No schema, pricing policy, request contract, or additional API was introduced.
- `tests/cart-store.test.mjs`, `cart-quote-client.test.mjs`, `cart-ui.test.mjs`:
  state, request sequencing, server failures, localized rendering, and Sheet
  configuration checks. Existing quotation API tests also verify presentation data.

## State

The persisted `atelier-cart-v1` value contains `items`, optional normalized
`discountCode`, and customer `notes` keyed by selection identity. Notes are limited
to 500 characters per cart line, restored only for existing selections, and removed
when their line or the cart is cleared. Older saved carts without notes still load.
Notes never enter the quotation request and changing them does not refresh pricing.
Product keys use product ID plus exact option key; bundles use
offer ID. Identical selections merge. A bundle is one indivisible cart selection;
the badge sums requested product/bundle quantities, not internal bundle contents.

Actions: `addProduct`, `addBundle`, `increase`, `decrease`, `setQuantity`, `remove`,
`clear`, `applyCode`, `removeCode`. `setOpen` and `rememberDetails` affect only
ephemeral UI state. Prices and quotation errors never enter persistent state.

Limits reuse Phase 1: 50 lines, 100 units per line, and 1,000 total requested units.
Over-limit actions leave prior selections intact and show a notice. Quantity input
commits on blur/Enter; plus/minus commits immediately. Below-one quantities do not
implicitly remove selections; a separate Remove action is provided.

Removing the last line clears the coupon in the same state update, as does Clear
cart. Empty carts cannot accept or persist a code. Hydration repairs older saved
empty carts with leftover codes, so shopping again never reuses a cleared coupon.

Hydration is explicit after mount. SSR uses an empty, disabled cart, preventing
localStorage/React hydration mismatch and premature actions overwriting saved data.
Saved selections are validated and duplicates merged. Corrupt data is not trusted:
a visible notice asks the customer to review the restored cart. Blocked storage
degrades to in-memory operation with a warning.

## Authoritative quotes

The provider submits selections and one code to the existing quote endpoint after
250 ms of inactivity. Pending requests are aborted; a sequence guard also rejects
late successes/errors from fetch implementations that ignore cancellation.
Any changed selection/code immediately hides the prior quote, before the next
effect runs. For unchanged selections, periodic/focus/expiry checks retain the last
server quotation for display while marking it as refreshing; the Checkout action is
temporarily disabled while validation runs. There is no loading message or panel collapse,
and quantities, notes, coupon removal, and other shopping actions remain usable.
Confirmed failures discard the old quote and keep `canCheckout` false. These display-only
snapshots never authorize checkout or replace future server-side recalculation.
Refresh callbacks read live selections, not an earlier interval closure.

Server validation errors remain separate from selections. Invalid/expired items
are retained with translated messages and removal controls. A submitted code is
not labeled an applied discount until the quote confirms it. Codes may accompany
bundles; eligibility and arithmetic remain entirely on the server.
Pending coupon responses are aborted/ignored after emptying the cart, and a queued
coupon toast checks live cart state before appearing.

Names/images are presentation only. Added selections carry ephemeral metadata;
successful server quotes refresh it. On a cold restore where quotation fails,
unknown names use explicit product/bundle identifier placeholders. No stale prices
are shown. Image and localized-name metadata is not persisted.

## UI and checkout boundary

Single-option product cards add directly. Multi-option cards lead to the existing
detail page for explicit option selection. Details add the selected option and
quantity; offer cards/details add complete bundles. Successful additions open the
Sheet. The floating button uses logical-end positioning and safe-area spacing.
Arabic opens the Sheet from the left; English from the right. The mobile Sheet is
full-width, uses dynamic viewport height, and has an independently scrollable body.
Existing Base UI Sheet supplies modal focus management and Escape/close behavior.

Both Sheet and full page show only server-priced line subtotals, never unit prices.
Cart-page cards show the subtotal in bold and, when discounted, cross out the
server-returned original line total for the entire requested quantity. There are
no line-total, unit-price, or net-price labels. The page summary likewise shows
the payable merchandise amount in bold, crossing out its pre-code subtotal when
an order discount applies. Sheet cards show the localized name, selected option,
and line subtotal; bundles also list their included products. Rounded image cards have quantity
and remove controls below the content on mobile and a collapsible additional-notes
footer. Both views explain that prices may change during checkout, coupon codes can
be added at checkout, and city-based delivery fees may be calculated there.
The page shows only Apply when no code is selected, or Remove code once
one is selected. Remove a selected code before entering another. Rejected codes
also retain Remove so customers can recover without needing another valid code.
Client/server coupon errors appear
as helper text under the field plus a translated toast, not a large page-wide banner.
An empty or whitespace-only coupon field is optional: submitting it clears any local
validation feedback without an error or toast. Removing a code also clears its feedback;
late errors cannot label the now-empty field.
Valid codes below their minimum remain selected and removable without an error or
toast. An informational badge shows the server-returned remaining spend and reward
(JOD for fixed codes, percent for percentage codes). Subsequent bill checks update
the badge, apply the code when eligible, or restore the badge if the subtotal drops.
Repeated background validation does not repeat the same toast. Stale-item and
network errors still use the cart-level feedback. Money display reuses `formatPrice`; no client total calculation,
invented shipping, or tax calculation is present.

Only the Sheet's item list scrolls. Its subtotal, information messages, and actions
stay pinned outside that list. The Sheet shows only the server merchandise subtotal,
not delivery fees, code discounts, or grand totals; order-level discounts remain on the
cart page. Unchanged-cart background checks leave the displayed subtotal in place
and disable Checkout. New selections or invalid quotes show an unknown-value
placeholder instead of an unrelated old amount. An empty hydrated cart hides the
subtotal, checkout action, and purchase information notices. The Sheet footer keeps
only Continue Shopping. The cart page uses its existing header shopping link, with
no duplicate action in the shared empty state.
Product cards display localized categories; bundles use a shared component category
when all products have the same category, otherwise a localized bundle grouping.
The smaller counter and image leave more horizontal room for the product name.

The Sheet's Checkout link opens the locale's `/cart`, never a checkout form.
It is temporarily disabled while a quote is pending, but remains available after
an error so customers can reach the page's coupon field and correction controls.
Actual checkout must require `canCheckout` plus server-side recalculation; a failed
quote never authorizes purchasing.
No checkout route currently exists. Proceed to Checkout is visibly disabled with
an explanation, not a broken link or simulated checkout.

Checkout must later add its real route, recalculate with `quoteCart` before order
creation, and handle inventory/concurrency, shipping, taxes, forms, and payments.
Quotes are not reservations or price locks. Cross-tab cart synchronization is not
implemented; localStorage is restored on page load.

## Verification

Run `npm test`, `npx tsc --noEmit`, `npm run lint`, and a final `npm run build`.
UI tests exercise English/Arabic rendering, badge quantities, safe-area/mobile
Sheet configuration, hydration safety, and disabled checkout. They are not a
substitute for real browser touch, focus-trap, or layout testing.
