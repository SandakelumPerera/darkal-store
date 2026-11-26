# Phase 2: Cart quotations with fulfillment

`POST /api/cart/quote` and `quoteCart(input)` extend the existing quotation path.
Omitting fulfillment preserves the exact cart-only response shape, does not query delivery
configuration, and does not require signing configuration. Existing cart UI/state is unchanged.

## Server configuration

Set `QUOTATION_SIGNING_SECRET` to a dedicated high-entropy random secret, at least 32 UTF-8
bytes, in the server environment. Do not prefix it with `NEXT_PUBLIC_`, commit it, expose
it to clients, or reuse an administrator password. Use the same secret across instances.
There is no fallback secret: fulfillment quotes return HTTP 503 (`quoteSigningUnavailable`)
when signing is unconfigured or the configured key is too short.

Generate a suitable value locally, for example:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Rotating the secret invalidates outstanding acknowledgments. Old keys are not retained.
No database migration, new library, order model or payment configuration is required.

## Request

```json
{
  "items": [
    { "type": "product", "productId": "000000000000000000000001", "optionKey": "small", "quantity": 2 },
    { "type": "bundle", "offerId": "000000000000000000000002", "quantity": 1 }
  ],
  "discountCode": "SAVE",
  "fulfillment": { "method": "DELIVERY", "cityIdentifier": "amman" }
}
```

Pickup uses `"fulfillment": { "method": "PICKUP" }` with no city field. Its response
includes the configured `pickupLocation`, whose details are also fingerprinted for orders.
Delivery requires an active city's stable identifier. Selection fields are strict:
client prices, fees, totals and unexpected properties are rejected, not trusted.
All existing quantity, line and actual UTF-8 body limits still apply.

## Response additions

A fulfillment quote contains all existing `CartQuotation` fields plus:

- `originalMerchandiseTotalFils`: original selected product/bundle prices times quantities,
  before option discounts, bundle offers and discount codes.
- `merchandiseSavingsFils`: original merchandise total minus `finalMerchandiseTotalFils`.
- `fulfillment`: method, selected public city (`identifier`, bilingual `name`) or `null`
  for pickup, `deliveryFeeFils`, and `freeDeliveryEligible`.
- `finalPayableTotalFils`: `finalMerchandiseTotalFils + fulfillment.deliveryFeeFils`.
- `acknowledgment`: `{ token, issuedAt, expiresAt }`, with epoch-millisecond timestamps.

As in the existing cart, pre-discount amounts can overflow while the payable amount remains
safe. The two original/savings aggregate fields are then explicitly `null`; no unsafe
monetary number is emitted. Every actual payable amount must be a non-negative safe integer.

`merchandiseSubtotalFils` retains its existing meaning: after per-option and bundle
discounts, before the discount code. `discountAmountFils` remains coupon savings only.
`finalMerchandiseTotalFils` includes every merchandise discount and is the free-delivery
threshold basis. Percentage/fixed codes still apply alongside bundles; pending minimum-spend
codes preserve existing behavior. Coupon evaluation never includes delivery fees.

The Phase 1 delivery resolver reads current MongoDB settings and active cities on every call.
Enabled free delivery applies inclusively at the threshold, including a zero threshold.
Pickup must be enabled, costs zero and reports `freeDeliveryEligible: false` (not a delivery).
Invalid/disabled cities are rejected even when free delivery would otherwise apply.
No Next cache, in-memory rate cache or browser price snapshot authorizes a quote.

## Acknowledgment verification

To validate a previously displayed fulfillment quote, submit the same request and add
`"acknowledgment": "<previous quotation.acknowledgment.token>"`.

The server authenticates the token before database reads, then reruns the existing
authoritative product, option, bundle, coupon and delivery calculations. It compares the
fresh result's canonical fingerprint before returning an acknowledged quote. Successful
verification returns a fresh short-lived acknowledgment, not an extension of an old price.

Tokens are versioned HMAC-SHA256 signatures over a SHA-256 quote fingerprint and a fixed
five-minute validity window. Verification uses a timing-safe signature comparison and
strict, bounded, canonical base64url payloads. Clients cannot alter signed claims or submit
a quotation object as proof of price. Outer response timestamps are informational; the
signed timestamps are authoritative.

The fingerprint binds ordered selections, quantities, component prices, active line
discounts, applied/pending coupon identity and values, monetary aggregates, fulfillment
method, city identifier, pickup-location details, effective fee, free-delivery eligibility, payable total and currency.
Catalog/city display names/images and acknowledgment timestamps are excluded. A display-only rename does
not invalidate a price; changing cities with equal fees still does. Delivery-rule changes
that produce an identical effective quote do not invalidate its acknowledged price.

Structured errors retain `{ code, error, issues: [{ code, message, path }] }`:

- HTTP 400: malformed selections, unexpected price fields, acknowledgment without fulfillment.
- HTTP 422: unavailable city/pickup, expired offer/coupon, invalid/overflowing payable amounts.
- HTTP 409: `quoteAcknowledgmentInvalid`, `quoteAcknowledgmentExpired`, or `quoteChanged`.
- HTTP 503: signing configuration unavailable.

Fulfillment issues point to `fulfillment.cityIdentifier` or `fulfillment.method`;
acknowledgment issues point to `acknowledgment`. Existing item/coupon error paths are unchanged.
On acknowledgment failure, obtain a fresh quote without the old token and review its prices.
Responses, including errors, remain `Cache-Control: private, no-store`.

## Future order integration boundary

Order creation must require both fulfillment and acknowledgment, call `quoteCart` again,
and use only its current returned amounts. A valid token is proof of a server-issued quote,
not proof of affirmative user consent, stock reservation, a price lock or a one-time order
authorization. It is replayable only during its lifetime and only while the recomputed quote
matches. Replay/idempotency and atomic order/inventory consistency belong to order creation.
Cross-collection reads are not a transaction; acknowledgment does not close the race between
the final database reads and a future order write.

## Verification

Targeted tests: `node --import ./tests/register-app-modules.mjs --test
tests/cart-delivery-quotation.test.mjs tests/cart-quote-acknowledgment.test.mjs`.
They execute real route, pricing, delivery and signing code with mocked MongoDB reads.
