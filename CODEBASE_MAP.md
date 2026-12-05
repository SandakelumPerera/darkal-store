# CODEBASE MAP

## Root configuration & entry points
- `package.json` — Next.js app manifest; scripts: dev, build, start, test
- `next.config.ts` — Next.js configuration
- `tsconfig.json` — TypeScript configuration
- `eslint.config.mjs` — ESLint configuration
- `proxy.ts` — Development proxy entry

## app/ — Next.js App Router (pages + API routes)
- `app/[locale]/layout.tsx` — Localized root layout and metadata; defines the root locale parameter
- `app/document.tsx` — HTML document and shared providers used by the root layout
- `app/globals.css` — Global styles
- `app/fonts.ts` — Font configuration
- `app/api/` — API route handlers (contact, checkout, orders, cart, admin, product-images, uploads, health)
- `app/[locale]/` — Localized pages (shop, cart, checkout, contact, terms, privacy, admin sections)

## components/ — React UI components
- `components/ui/` — shadcn/ui base primitives (button, input, dialog, table, etc.)
- `components/shared/` — Site shell, header, footer, navigation, product card, language/theme switchers
- `components/cart/` — Cart UI, provider, items, discount, buy-now button
- `components/checkout/` — Checkout form, order summary, confirmation
- `components/products/` — Product catalog, details, gallery, cart card, option price
- `components/Home/` — Homepage sections (hero, offers, featured products, banners)
- `components/legal/` — Legal page and contact components
- `components/promotions/` — Discount code card

## lib/ — Core service modules & data access

- `lib/page-metadata.ts` — Shared locale-only metadata via `next/root-params`
- `lib/order-service.ts`, `order-data.ts`, `order-http.ts`, `order-validation.ts` — Order domain logic
- `lib/delivery-service.ts`, `delivery-data.ts`, `delivery-validation.ts`, `delivery-config.ts` — Delivery domain logic
- `lib/cart-store.ts`, `cart-quote-controller.ts`, `cart-pricing.ts`, `cart-purchase.ts` — Cart domain logic
- `lib/checkout-submission.ts`, `checkout-api.ts`, `checkout-receipt.ts` — Checkout submission flow
- `lib/admin-auth.ts`, `admin-order-data.ts`, `admin-product-data.ts`, `admin-delivery-data.ts` — Admin domain logic
- `lib/email/brevo.ts`, `order-templates.ts` — Email sending (Brevo) and templates
- `lib/mongodb.ts` — MongoDB connection

## models/ — Mongoose data models
- `models/Product.ts`, `Category.ts`, `ProductSequence.ts`, `Order.ts`, `DiscountCode.ts`, `DeliverySettings.ts`, `DeliveryCity.ts`, `BundleOffer.ts`, `GuestRateLimit.ts`, `AdminUser.ts`

## data/ — Static data & catalog definitions
- `data/products.ts`, `product-catalog.ts`, `product-images.ts`, `category.ts` — Product catalog data and category types
- `lib/category-data.ts` — Database-backed category reads shared by storefront and admin
- `scripts/category-migration-names.ts`, `scripts/category-migration-seed.ts`, `scripts/migrate-categories.ts` — One-time historical category migration
- `data/order.ts`, `offers.ts`, `bundle-offer.ts`, `delivery.ts`, `discount-code.ts`, `legal-content.ts`, `contact.ts` — Domain data
- `data/admin-*.ts`, `cart-quotation.ts`, `cart-fulfillment.ts`, `types.ts`, `public-discount-codes.ts` — Admin/cart/shared types & data

## messages/ — Internationalization
- `messages/en.json`, `messages/ar.json` — English and Arabic message bundles

## utils/ — Helper utilities
- `utils/money.ts`, `date-time.ts`, `digits.ts`, `discount-code.ts`, `bundle-pricing.ts`, `offer-pricing.ts`, `option-pricing.ts`, `countdown.ts`, `schedule.ts`, `form-errors.ts`, `i18n/*` — Shared helpers

## tests/ — Test suite
- `tests/*.test.mjs` — Unit/integration tests (cart, checkout, orders, delivery, admin, catalog, etc.)
- `tests/helpers/` — Test fixtures (guest order, cart delivery, admin user/order, admin list)
- `tests/register-app-modules.mjs`, `register-react-modules.mjs` — Test module registration
