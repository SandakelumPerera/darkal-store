import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { BrevoEmailError, sendBrevoEmail } from '@/lib/email/brevo';
import { assertGuestWriteOrigin } from '@/lib/order-http';
import {
  consumeGuestLimit,
  guestNetworkIdentity,
} from '@/lib/guest-order-rate-limit';
import { CartQuotationError } from '@/lib/cart-validation';
import { OrderApiError } from '@/lib/order-errors';
import { readCartQuotationJson } from '@/lib/cart-quotation-http';

const singleLine = (maximum: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maximum)
    .regex(/^[^\r\n\u0000]*$/);
const contactSchema = z
  .object({
    name: singleLine(100),
    email: z.string().trim().max(254).pipe(z.email()),
    phone: z
      .string()
      .trim()
      .max(40)
      .regex(/^[^\r\n\u0000]*$/)
      .optional(),
    subject: singleLine(200),
    message: z.string().trim().min(1).max(5000),
  })
  .strict();

const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char]!,
  );

export async function POST(request: NextRequest) {
  try {
    assertGuestWriteOrigin(request);
    if (
      request.headers.get('content-type')?.split(';')[0].trim() !==
      'application/json'
    ) {
      return NextResponse.json(
        { code: 'contentTypeInvalid' },
        { status: 415, headers },
      );
    }
    // Count malformed attempts as well as valid submissions. Without a trusted IP header,
    // the network budget is shared by all visitors, as in guest checkout.
    await consumeGuestLimit(
      'contact-network',
      guestNetworkIdentity(request),
      20,
      60 * 60 * 1000,
    );
    const parsed = contactSchema.safeParse(
      await readCartQuotationJson(request),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { code: 'invalidRequest' },
        { status: 400, headers },
      );
    }
    const { name, email, phone, subject, message } = parsed.data;
    await consumeGuestLimit(
      'contact-email',
      email.toLowerCase(),
      5,
      60 * 60 * 1000,
    );
    const recipient = z
      .email()
      .safeParse(process.env.CONTACT_RECIPIENT_EMAIL?.trim());
    if (!recipient.success) throw new BrevoEmailError('configuration');
    const text = `Name: ${name}\nEmail: ${email}\n${phone ? `Phone: ${phone}\n` : ''}Subject: ${subject}\n\n${message}`;
    await sendBrevoEmail({
      to: recipient.data,
      subject: `Contact: ${subject}`,
      replyTo: email,
      text,
      html: `<div dir="auto" style="white-space:pre-wrap">${escapeHtml(text)}</div>`,
    });
    return NextResponse.json({ success: true }, { headers });
  } catch (error) {
    if (error instanceof CartQuotationError) {
      return NextResponse.json(
        { code: error.issues[0]?.code ?? 'invalidRequest' },
        {
          status: error.status,
          headers: {
            ...headers,
            ...(error instanceof OrderApiError && error.retryAfter
              ? { 'Retry-After': String(error.retryAfter) }
              : {}),
          },
        },
      );
    }
    const status =
      error instanceof BrevoEmailError
        ? error.code === 'configuration'
          ? 503
          : error.code === 'timeout'
            ? 504
            : 502
        : 500;
    return NextResponse.json(
      { code: 'contactUnavailable' },
      { status, headers },
    );
  }
}
