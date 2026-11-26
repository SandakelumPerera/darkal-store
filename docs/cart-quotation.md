# Server-side cart quotations

`POST /api/cart/quote` is public, Node-only, and returns `Cache-Control: private, no-store`.
All amounts are integer JOD fils. Cart-only quotes exclude delivery. Optional fulfillment
quotes support delivery and pickup; see `docs/cart-delivery-quotation.md`.
No taxes, orders, or payment are implemented here.

## Request

```json
{
  "items": [
    { "type": "product", "productId": "000000000000000000000001", "optionKey": "5g", "quantity": 2 },
    { "type": "bundle", "offerId": "000000000000000000000002", "quantity": 1 }
  ],
  "discountCode": "SAVE"
}
```

Discount codes are optional, trimmed, and uppercased with the existing validator.
IDs are 24-character hexadecimal ObjectIds, normalized to lowercase.
Option keys are exact, case-sensitive keys (1–200 characters).
Unknown fields, including client prices, are rejected rather than silently trusted.
Limits: 32 KiB actual UTF-8 body, 50 lines, 100 units per line, 1,000 requested
product/bundle units across the cart. Bundle component quantities remain governed
by existing bundle definitions and pricing rules. Duplicate lines are permitted,
count toward limits, and price independently; database lookups are deduplicated.

## Response

Success is HTTP 200 with `{ "quotation": ... }`, containing:

- `items`: validated selection identifiers, type, quantity, `originalUnitPriceFils`,
  `effectiveUnitPriceFils`, `lineTotalFils`, `discount`, and `options`.
- `originalLineTotalFils`: server-calculated original price for the whole line,
  used for crossed-out cart-page prices, not a unit price. Omitted only when the
  original amount cannot be represented as a safe integer while its discounted
  payable line is still safe; this does not change the payable pricing policy.
- Phase 2 adds optional `presentation: { name: { en, ar }, image, category: { en, ar } }` to each line,
  plus optional localized `name` on bundle component options. These are selected,
  sanitized database display fields, never client prices or persisted cart totals.
- `discount`: null or `{ type: "option" | "bundle", amountFils, percentage?, expiresAt }`;
  amounts are per selected product/bundle unit; expiry is epoch milliseconds or null.
- `options`: `{ productId, optionKey, quantity, originalUnitPriceFils }` entries,
  with quantities **per selected unit** (one for a regular product; component
  quantities per bundle). Component prices inside bundles are always original prices.
- `merchandiseSubtotalFils`: sum of lines after option/bundle discounts.
- `appliedDiscountCode`: null or `{ code, type, value, discountAmountFils }`.
- `pendingDiscountCode`: null or `{ code, type, value, minimumSubtotalFils,
  remainingSubtotalFils }`. A valid code below its minimum is informational, not
  an error: HTTP 200, no applied code, zero code discount, unchanged payable total.
  Each subsequent quote recomputes the shortfall from live discounted merchandise
  prices and automatically applies the selected code once eligible.
- `discountAmountFils`, `finalMerchandiseTotalFils`, and `currency: "JOD"`.

Errors use `{ code, error, issues: [{ code, message, path }] }`.
Malformed requests are HTTP 400; oversized bodies 413; stale selections and
invalid/expired/disabled codes 422. Unexpected failures return a generic HTTP 500 without
database details or issue internals. Semantic validation is fail-fast; Zod input
errors include all detected issues. Paths identify the cart line or discount code.

## Calculation and reuse

`quoteCart(input)` in `lib/cart-pricing.ts` validates input, loads projected live
MongoDB records through `lib/cart-pricing-data.ts`, and calculates against a single
post-load clock value. Models and data operations stay server-only.

`calculateOptionPrice` supplies active, unexpired option discounts with existing
half-up per-unit rounding. `calculateBundlePrice` validates bundle selections and
subtracts the bundle's fixed discount from original component prices, ignoring
option discounts. Each effective unit price is multiplied by requested quantity.

`evaluateCartDiscount` independently checks code eligibility and dispatches fixed
or percentage calculations against the discounted merchandise subtotal, including
bundles. Percentage codes round half-up once at subtotal level using exact integer
arithmetic. Fixed discounts are capped at the subtotal. All codes must leave a
positive final merchandise total: 100% codes, oversized fixed codes, and rounding
that reduces the payable amount to zero are rejected. Zero-priced individual
products remain allowed by the existing Product schema if the cart subtotal is positive.
Every multiplication and sum must remain within JavaScript's safe integer range.

No model/schema changes or new dependencies are required.

Future checkout/order creation must require fulfillment and a valid signed
acknowledgment, then call `await quoteCart({ ...rawSelections, fulfillment, acknowledgment })`
again immediately before constructing its server-side order amounts. Never accept
browser totals or a previous quotation as proof of price. Quotes do not reserve
stock or lock catalog prices; reads across collections are not a transactional
snapshot. Checkout must separately address any required inventory reservation
and atomic order consistency.

Tests: `node --import ./tests/register-app-modules.mjs --test tests/cart-pricing.test.mjs tests/cart-quotation-api.test.mjs`.
The API test mocks MongoDB/model reads; it does not require a live MongoDB instance.
