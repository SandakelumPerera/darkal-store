# Phase 1: Delivery configuration

## Administration

- Localized workspace: `/en/admin/delivery` and `/ar/admin/delivery`.
- Cities use the shared sortable/filterable/paginated DataTable.
- Create/edit forms use React Hook Form, Zod and existing inputs, buttons and notifications.
- Cities can be activated/deactivated in the editor; deletion requires confirmation.
- City identifiers are normalized lowercase slugs, uniquely indexed and immutable.
- MongoDB ObjectIds identify admin resource URLs; public consumers use the stable city identifier.
- Settings are stored in one `DeliverySettings` document with `_id: "global"`.
- Absent settings mean free delivery and pickup are disabled.
- Pickup supports exactly one bilingual location. Name/address are required when enabled;
  instructions are optional. Disabling pickup preserves the admin's saved details.

## Protected API

All operations reuse `isAdminRequest` and connect to MongoDB only after authorization.

| Endpoint | Methods |
| --- | --- |
| `/api/admin/delivery-cities` | GET, POST |
| `/api/admin/delivery-cities/[id]` | GET, PUT, DELETE |
| `/api/admin/delivery-settings` | GET, PUT |

City payload: `{ identifier, name: { en, ar }, feeFils, isActive }`.

Settings payload: `{ freeDeliveryEnabled, freeDeliveryThresholdFils, pickupEnabled,
pickupLocation: { name: { en, ar }, address: { en, ar }, instructions?: { en, ar } } }`.

API amounts are non-negative safe integers in fils; forms accept JOD with up to three
decimal places and use the existing exact decimal-to-fils conversion. Fractional fils
are rejected rather than rounded. A zero free-delivery threshold makes all valid
delivery selections free when enabled.

## Public server interface

`getPublicDeliveryConfig()` in `lib/delivery-config.ts` reads fresh MongoDB data.
It returns only active cities (`identifier`, bilingual name, `feeFils`), enabled flags,
an enabled threshold (otherwise `null`), and enabled pickup details (otherwise `null`).
Database IDs, timestamps and version fields are not returned. This is a server-only
interface, not an additional public HTTP endpoint.

## Delivery service

`resolveDelivery(selection, discountedMerchandiseSubtotalFils)` in `lib/delivery-service.ts`:

- Selection is `{ method: "DELIVERY", cityIdentifier }` or `{ method: "PICKUP" }`.
- The caller must supply the authoritative server quotation's discounted merchandise
  subtotal after bundle offers and discount codes, not a subtotal from the browser.
- Delivery requires a currently active city, even if the free-delivery threshold is met.
- Fees come from the current city record. Free delivery applies at or above the threshold.
- Enabled pickup costs zero; disabled pickup is rejected.
- Extra selection properties (including a client-supplied fee) are rejected.
- No caching, cart changes, checkout integration, orders or payments are introduced.

`lib/delivery-data.ts` owns database reads; `lib/admin-delivery-data.ts` owns admin
mutations. The resolver and public projection contain no Mongoose queries.

## Verification

Focused tests: `node --import ./tests/register-app-modules.mjs --test tests/*delivery*.test.mjs`.
Tests exercise real schemas, Mongoose document validation and route handlers, with mocked
MongoDB persistence. Unique-index metadata and duplicate-key handling are tested; live
MongoDB concurrency/index enforcement and interactive browser flows are not covered.

Configure the existing `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` and
`MONGODB_URI` appropriately for production. Authentication behavior is unchanged.
