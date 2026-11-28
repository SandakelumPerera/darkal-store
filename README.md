This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Contact email

The Contact page sends email through Brevo only. Set these server environment variables in `.env.local` or your hosting environment:

- `BREVO_API_KEY`: Brevo API key.
- `BREVO_SENDER_EMAIL`: sender email verified in Brevo.
- `BREVO_SENDER_NAME`: sender display name.
- `CONTACT_RECIPIENT_EMAIL`: inbox receiving contact messages.
- `APP_ORIGIN`: public site origin, including the scheme (for example, `https://example.com`).

Contact rate limiting uses the existing MongoDB connection (`MONGODB_URI`) and `GUEST_CHECKOUT_SECRET` (at least 32 bytes). It allows 20 attempts per network and 5 valid submissions per sender email per hour. `ORDER_TRUSTED_IP_HEADER` can identify the visitor network only when your ingress overwrites that header with a single valid IP. Without it, the network budget is shared by all visitors. Brevo requests time out after five seconds; failed contact sends retain the form draft.

## Order email

Order placement and admin status updates use the same Brevo sender configuration. `APP_ORIGIN` is required for absolute confirmation links. Checkout sends an allowlisted `x-locale` header (`en` or `ar`), with `Accept-Language` fallback; the order stores this preference separately from its immutable snapshot. Legacy orders default to English. Confirmation links require the original guest browser session and contain no access tokens.

Only newly inserted orders send a placement email; idempotent replays and unsuccessful/conflicting admin updates do not send. ACCEPT, OUT_FOR_DELIVERY, COMPLETE, and CANCEL send the corresponding localized status message after the atomic revision update. OUT_FOR_DELIVERY changes fulfillment status without changing order/payment status. Email errors are logged without customer details or provider response bodies and never roll back or fail a saved order. Sending is awaited with the existing five-second timeout; delivery is best effort, with no automatic resend or durable email queue.

## Help Centre details

The Help Centre reads sample phone, WhatsApp, email, bilingual address, and opening hours from the server-side `getContactDetails()` loader in `data/contact.ts`. The same data is exposed by `GET /api/contact-information`. Replace this loader with persisted settings when adding the admin interface. These values are dummy data and must be replaced before publishing.

Set `NEXT_PUBLIC_STORE_MAP_EMBED_URL` to a Google Maps embed URL and `NEXT_PUBLIC_STORE_MAP_DIRECTIONS_URL` to the matching directions link. The backend defaults preserve the current preview map location. Configure the actual store location before publishing. Restart/rebuild after changing public environment variables.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
