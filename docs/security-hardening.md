# Security and form hardening

Product name, description and notes limits are shared between the form, request
schema and Mongoose (150, 2000 and 1000 characters per language). Product options
are limited to 50. Bounded textareas show translated counts linked through
`aria-describedby`; count subscriptions select only the relevant form fields.

Existing cart rules remain authoritative: 50 lines, 100 units per line and 1000
units in total. The existing quantity maximum of 100 is preserved. Offer item
limits, percentage rules (including product discounts of 1–99%), monetary
validation, order recalculation, login/contact/checkout throttles, session cookie
flags and admin noindex metadata are retained.

Product, category and offer upload mutations require database-backed admin
authorization. Before parsing multipart data they share a per-admin MongoDB
budget of 30 submissions per 10 minutes, returning 429 and `Retry-After`. The
budget includes submissions without a new image. Multipart bodies are bounded
to 16 MiB while streaming, including requests without Content-Length. Existing
per-image limits remain 5 MiB for products/categories and 4 MiB for offers;
counts remain three, one and one respectively. Sharp enforces JPEG/PNG/WebP
content, MIME and extension allowlists, a 6000×6000 decoded dimension cap, and
rejects animated/multipage content. Images are oriented, resized within 2000×2000
and recompressed. Existing safe storage names and path containment are retained.
Rate-limit messages and newly added validation messages have EN/AR translations.

Global headers add nosniff, a strict-origin referrer policy, frame denial and
disabled camera/microphone/geolocation/payment/USB permissions. Existing order
responses retain their stricter no-referrer header. CSP starts in **report-only**
mode: local fonts, same-origin assets/API calls, image previews and Next.js inline
hydration/styles are covered. Google Maps frames allow `www.google.com` and
`maps.google.com`; email calls run on the server and need no browser CSP source.

Before enforcing CSP, verify a production deployment with the actual
`STORE_MAP_EMBED_URL` and persisted remote product images. Review browser CSP
console reports during EN/AR navigation, checkout, admin uploads, image previews
and map loading; add only the exact required origins. There is no report
collection endpoint. Live map rendering and visual RTL behavior were not
verified as part of the automated validation checks.

Regression coverage is limited to `tests/security-form-validation.test.mjs`:
oversized text and invalid prices/options, spoofed/oversized/dimension-limited
images, and cart/order quantity limits. It uses no live MongoDB service.
