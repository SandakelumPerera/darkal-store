# Phase 3: Guest COD orders

No customer account, OTP, online payment, email delivery, checkout UI or admin order UI is
introduced. All endpoints use private/no-store responses. All amounts are integer JOD fils.

## Configuration

- Keep `QUOTATION_SIGNING_SECRET` from Phase 2.
- Add an independent, high-entropy `GUEST_CHECKOUT_SECRET` of at least 32 UTF-8 bytes.
  Never use a `NEXT_PUBLIC_` variable. Keep it stable across deployments and instances:
  rotating it invalidates guest sessions and their order-access association.
- Set `APP_ORIGIN` to the exact browser origin, e.g. `https://shop.example` (no trailing
  slash). Without it, the request URL's origin is used.
- Optionally set `ORDER_TRUSTED_IP_HEADER` to a single-IP header that your trusted ingress
  **overwrites**. Never configure a header clients can control. Missing/malformed configured
  headers fail closed. Arbitrary `X-Forwarded-For` is not trusted.
- Existing `MONGODB_URI` and index-creation permissions are required.

For secrets: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
Production requires HTTPS; guest cookies are Secure, HttpOnly, SameSite=Strict and use a
`__Host-` prefix. Development cookies support localhost HTTP.

## 1. Initialize a guest checkout

`POST /api/checkout/session` with the same-origin `Origin` header, using browser credentials.
No customer fields are sent. Existing valid sessions are reused, not replaced.

Success: HTTP 200 `{ "authenticated": true, "expiresAt": 1800000000000 }`, plus a server-issued
HttpOnly cookie for a new session. The signed random session expires after 30 days. This is
anonymous guest ownership, not a customer account. There is no cookie-loss recovery flow in
this phase; references alone never recover access.

## 2. Obtain a quotation

Use the existing `POST /api/cart/quote` with items, optional discount code and fulfillment.
Preserve `quotation.acknowledgment.token`. Pickup quotes now include the sole configured
`fulfillment.pickupLocation`; its bilingual name, address and instructions are fingerprinted.
Changing that location requires acknowledgment of a fresh quote.

## 3. Create an order

`POST /api/orders`

Headers:

```text
Origin: https://shop.example
Content-Type: application/json
Idempotency-Key: <client-generated UUID, reused for retries of this submission>
Cookie: <browser-managed guest session cookie>
```

Example delivery body:

```json
{
  "items": [
    { "type": "product", "productId": "000000000000000000000001", "optionKey": "small", "quantity": 2 },
    { "type": "bundle", "offerId": "000000000000000000000002", "quantity": 1 }
  ],
  "discountCode": "SAVE",
  "fulfillment": { "method": "DELIVERY", "cityIdentifier": "amman" },
  "customer": {
    "firstName": "Ahmad",
    "lastName": "Ali",
    "email": "ahmad@example.com",
    "mobile": "0791234567"
  },
  "deliveryAddress": {
    "streetAddress": "Example Street",
    "building": "12",
    "apartment": "3",
    "landmark": "Near the school"
  },
  "notes": "Please call on arrival.",
  "acknowledgment": "<quotation.acknowledgment.token>"
}
```

Pickup uses `{ "method": "PICKUP" }` and must omit `deliveryAddress`. Clients cannot supply
a pickup location, city name, price, fee, total, status, currency or payment method.
COD/JOD are server-controlled.

Customer names are trimmed (1–80 characters each); email is trimmed/lowercased and validated
(up to 254 characters), with basic known-disposable-domain/subdomain filtering.
`libphonenumber-js/mobile` validates Jordanian mobile metadata and normalizes to E.164,
e.g. `+962791234567`. This is formatting validation, **not** ownership verification.
Street address (3–300) and building (1–50) are required for delivery. Apartment (up to 50)
and landmark (up to 500) are optional. Notes allow line breaks and at most 2,000 characters.
Control characters and unknown input fields are rejected. The actual UTF-8 body limit is
32 KiB; existing cart quantity/line limits remain unchanged.

Creation success: HTTP 201 `{ "order": { ... }, "replayed": false }`.
An identical completed retry returns HTTP 200 with the same order and `"replayed": true`,
even if its old acknowledgment expired or the catalog subsequently changed.

The returned order contains `reference`, `snapshot`, `orderStatus`, `fulfillmentStatus`,
`paymentStatus`, `paymentMethod`, `currency`, `createdAt` and `updatedAt`.
`snapshot` contains normalized `customer`, `notes`, delivery-only `deliveryAddress`, and
the immutable `quotation` without its renewable acknowledgment.
The quotation contains validated item/component snapshots, original and discounted amounts,
coupon details, city or pickup-location snapshot, fee and payable total.
Initial statuses are `PENDING`, `UNFULFILLED` and `UNPAID`, independently stored.
No internal MongoDB ID, session hash, idempotency hash or request hash is returned.

## Changed quotation

HTTP 409:

```json
{
  "code": "quoteChanged",
  "error": "Review and confirm the updated quotation.",
  "issues": [{ "code": "quoteChanged", "message": "...", "path": ["acknowledgment"] }],
  "requiresConfirmation": true,
  "quotation": { "...": "fresh authoritative quote, including a new acknowledgment" }
}
```

No order is inserted. Show the updated quote and obtain customer confirmation before
resubmitting its new token. The same idempotency key can be reused because no order exists
yet. Tampered tokens are rejected, not silently replaced. Expired/disabled offers, coupon
errors and unavailable fulfillment return their existing structured pricing errors; no
invalid order is created.

## 4. Read a private confirmation

`GET /api/orders/<reference>` with the **same guest cookie** returns `{ "order": { ... } }`.
Missing/invalid/expired cookies return 401. Unknown or non-owned references return the same
404. Knowing the human-readable reference is never sufficient for access.

Other errors retain `{ code, error, issues: [{ code, message, path }] }`:
400 validation/idempotency key, 403 origin, 413 body size, 415 content type,
422 pricing/fulfillment, 429 abuse limit (`Retry-After`), 503 missing configuration.
`idempotencyConflict` is 409 for changed commercial intent under an already-used key.
`orderProcessing` is 409 with `Retry-After: 1` if a concurrent insert is not yet visible to
a majority read; retry with the same key. Unexpected failures return a generic 500.

See `docs/guest-orders-design.md` for atomicity, abuse limits and verification boundaries.
