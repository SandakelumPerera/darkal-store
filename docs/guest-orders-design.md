# Guest order integrity and verification

## Layering

- `lib/order-validation.ts`: shared strict Zod customer/address/order request contracts.
- `lib/order-snapshot-validation.ts`: immutable server snapshot contract/integrity assertions.
- `lib/order-service.ts`: orchestration, existing quote acknowledgment/recalculation, confirmation.
- `lib/order-data.ts`: MongoDB persistence, idempotency, reference allocation and private reads.
- `lib/guest-checkout-security.ts`: server-issued signed anonymous session and scoped hashes.
- `lib/guest-order-rate-limit.ts`: persistent atomic admission counters.
- `lib/order-http.ts`: same-origin checks and consistent private error responses.
- `models/Order.ts`: immutable identity/snapshots, statuses, initial history and indexes.
- `models/GuestRateLimit.ts`: expiring hashed admission counters.

No pricing algorithm is duplicated. Order creation calls the existing `quoteCart` path,
which resolves products, option discounts, bundles, percentage/fixed coupons and delivery
from current MongoDB data. Delivery thresholds use merchandise after every discount.
The persisted quote contains only authoritative values. Pickup details come from the same
delivery resolution, not a second configuration read or the browser.

## Atomic persistence and database capabilities

A read-only `hello` check of the configured MongoDB deployment identified a replica set,
logical sessions and max wire version 25: multi-document transactions are supported.
No transactions are required by this design: an order, its identity/idempotency data,
customer details, status history and every historical price/item/location snapshot are
inserted as **one document**, atomically. There are no inventory decrements, coupon usage
counters, payments or separate idempotency reservation documents to coordinate.

Creation uses majority write concern; replay and confirmation use majority read concern.
The unique compound `(guestSessionHash, idempotencyKeyHash)` index elects one concurrent
submission. Index initialization is awaited before any insert. On duplicate-key races,
the winner is read and its normalized request fingerprint checked before replay.
Commercial intent includes selections, coupon, fulfillment, customer, address and notes,
but excludes the renewable quote token. A reused key with different intent is rejected.
Idempotency records remain embedded for the order's lifetime; no TTL can reopen a duplicate.

References are `CS-<UTC YYYYMMDD>-<12 random uppercase hexadecimal characters>`.
A unique reference index plus bounded collision retries prevents overwrites. References
are identifiers, not credentials. Private reads include the guest ownership hash in the
database filter and never populate live products or delivery configuration.

Snapshots use a validated embedded object, no live document references. Creation copies
Zod-validated data; later catalog, bundle, coupon and delivery edits do not rewrite history.
Mongoose immutable fields, document-validation guards and query middleware reject snapshot/
identity rewrites, replacement operations, rename attacks and update pipelines. As with
any application-level immutability, privileged direct database writes can bypass these guards.

Order, payment and fulfillment statuses are independent. Only creation and private reads
are implemented; no status mutation API exists. Initial history records the three initial
states and timestamp. Future admin transitions must append history as part of the same
order-document update and enforce their own transition/authorization rules.

Cross-collection quote reads are not inventory reservations or price locks. The order
stores the freshly recomputed, acknowledged snapshot; concurrent later admin edits do not
change that accepted snapshot. Future inventory/coupon-limited workflows need their own
atomic conditional writes or transactions. No such workflow is implicitly introduced here.

## Guest access and abuse controls

A random 256-bit guest identifier is signed into an HttpOnly, same-site cookie. Only a
scoped HMAC ownership hash is persisted. Order references alone do not disclose PII.
Session and idempotency hashes are excluded from ordinary model projections and all
guest response serializers. Losing/expiring the cookie loses this guest confirmation
access; recovery/email links are explicitly outside this phase.

Persistent fixed-window counters are shared by all app instances, using atomic MongoDB
increments and unique `_id` keys. TTL cleanup is not used to determine admission.
Keys HMAC-hash identities; raw IP/email/mobile values are not stored in counter documents.

Default limits:

| Scope | Maximum | Window |
| --- | ---: | --- |
| Session initialization, network/global | 120 | 1 minute |
| Order submission, network/global | 300 | 1 hour |
| Order submission, guest session | 10 | 10 minutes |
| New-order attempts, normalized mobile | 3 | 1 hour |
| New-order attempts, normalized email | 5 | 1 hour |
| Confirmation reads, guest session | 60 | 1 minute |

If no trusted IP header is configured, network buckets are deliberately **global**;
spoofable forwarding headers cannot create unlimited buckets. Configure ingress-controlled
IP identity for production capacity and enforce additional edge/network limits there.
All submission attempts count toward network/session limits, including invalid requests
and completed retries. Contact counters are consumed after successful quote validation;
concurrent/failed insert attempts can conservatively consume admission slots without
creating an order. Abuse-counter writes need not transact with order persistence.
Counters fail closed on database errors. Rate limiting is not bot/identity verification.

Same-origin Origin checks, SameSite cookies and JSON-only writes reject cross-site order
submission. No CORS access or customer account authentication is added. No phone/email OTP
or actual delivery/email verification is claimed.

## Verification

Focused tests:

```sh
node --import ./tests/register-app-modules.mjs --test tests/order-*.test.mjs tests/guest-orders.test.mjs
```

Tests cover normalized Jordan mobiles, customer/address/notes limits, disposable domains,
COD/status defaults, snapshots, delivery/pickup, changed fees/prices/pickup locations,
expired quotes/offers/coupons, tampering, idempotent retries/concurrent writes, reference
collisions, origin/cookie/ownership controls, body limits, persistent counters and indexes.
They execute real schemas, Mongoose validation, services, signatures and route handlers
with mocked persistence; no existing database records are modified by the test suite.
The capability check was live and read-only. Replica-set failover, real unique-index races,
load limits and interactive browser checkout remain deployment/integration verification.

Dependency verification installed `libphonenumber-js` 1.13.17. `npm audit` reported ten
moderate advisories in existing shadcn/ESLint-related dependency chains, with no high or
critical advisories and none reported for libphonenumber-js. Unrelated dependency upgrades
were not applied in this phase.
