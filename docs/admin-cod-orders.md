# Phase 5: Admin COD orders

## Workspace

- `/[locale]/admin/orders`: existing workspace and shared TanStack v9 DataTable.
- `/[locale]/admin/orders/[reference]`: private detail view with immutable merchandise,
  bundle, discount, city/pickup, address, customer and notes snapshots.
- Search by reference/full customer name; filter order status, payment status and
  fulfillment method; sortable columns; newest first; ten entries per page.
- Orders and Products use server-side filtering, sorting and pagination, with a
  300 ms search debounce. The Orders list API projects only names and listing fields, not email, mobile, addresses,
  notes, full item snapshots or guest/session hashes.
- English/Arabic, logical layout/RTL, dark theme, loading/empty/retry states,
  status badges, pending locks, success/error toasts, and cancellation confirmation.
  The existing snapshot-only summary component is reused without pricing recalculation.

## Protected API

Uses the existing `isAdminRequest` cookie authentication, not guest ownership.
All responses, including errors, use `Cache-Control: private, no-store` and `Vary: Cookie`.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/admin/orders` | `{ items: AdminOrderRow[], total, page, pageCount }` |
| GET | `/api/admin/orders/[reference]` | `{ order: AdminOrder }` |
| PATCH | `/api/admin/orders/[reference]` | Updated `{ order: AdminOrder }` |

List queries accept one-based `page`, `pageSize` (default 10, capped at 50),
`search` (literal reference/customer-name matching), `orderStatus`, `paymentStatus`,
and `method`. `sortBy` and `sortDirection` control supported sortable columns;
the default is newest first, with `_id` as a stable tiebreaker. Pages beyond the
last page are clamped; an empty result returns page 1 and pageCount 0.

`GET /api/admin/products` returns the same envelope and accepts `category`
(slug or English name), `availability`, and `featured` filters. Archived products
remain excluded. SKU requests using `categorySlug` and optional `productId`
retain the existing `{ sku }` response. Product and offer editors explicitly read
bounded catalog pages when they require all products.

Mutation JSON is strictly `{ "action": "ACCEPT" | "CANCEL" | "COMPLETE", "revision": 0 }`.
`revision` comes from the detail response; clients cannot supply statuses, prices,
history, customer details or snapshots. JSON bodies are capped at 1,024 actual bytes.
PATCH requires a same-origin `Origin`; configure the existing `APP_ORIGIN` accurately
behind proxies, and configure the existing production admin credentials/session secret.

Errors use `{ code, error }`: 401 `unauthorized`, 403 `originRejected`,
404 `notFound` (including malformed references), 400 `invalidRequest`, 413/415
request size/type failures, 409 `conflict` or `invalidTransition`, generic 500
`requestFailed`. No database diagnostics or customer details are included in errors.

## Transitions and concurrency

- `ACCEPT`: PENDING → CONFIRMED.
- `CANCEL`: PENDING or CONFIRMED → CANCELLED.
- `COMPLETE`: CONFIRMED → COMPLETED.
- COMPLETED/CANCELLED are terminal. No re-opening or deletion.
- Payment and fulfillment statuses remain untouched, including on completion/cancellation.
  No collection/refund/payment action is provided.

After validating the persisted state and client revision, the service uses one atomic
`findOneAndUpdate` matching `_id`, `__v`, and current order/payment/fulfillment statuses.
It sets only order status, increments `__v`, and appends an ADMIN history entry
carrying the unchanged payment/fulfillment state. Mongoose timestamps/validators and
majority write concern apply. No multi-document transaction is needed. Concurrent or
repeated requests with the same revision cannot both succeed.

The frontend adopts the returned authoritative document. Conflicts or ambiguous network
failures reload the details before presenting more actions. A retry after a lost response
cannot append duplicate history with an old revision.

An additional `{ createdAt: -1, _id: -1 }` index supports newest-first listing;
existing indexes and immutable snapshots are preserved. No migration, backfill,
production order writes, payment processing or emails are part of this phase.

## Verification

`tests/admin-orders.test.mjs` exercises protected listing/details, delivery/pickup historical
snapshots, every valid/invalid transition, unchanged payment/fulfillment, version conflicts,
concurrent requests, request validation and cross-origin rejection. Persistence is mocked
at the collection boundary for updates, retaining real Mongoose casting, validators,
timestamps and immutability middleware.

`tests/admin-orders-ui.test.mjs` exercises manual server-page rendering without
local refiltering or sorting, pagination and localized SSR, private snapshot presentation, pending-action locks,
confirmation-dialog configuration, terminal states and conflict refresh. These are
not live-browser visual checks or a live MongoDB concurrency/load test.
