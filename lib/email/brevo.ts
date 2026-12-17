import 'server-only';
import { z } from 'zod';

type BrevoEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
};

export class BrevoEmailError extends Error {
  readonly code: 'configuration' | 'timeout' | 'network' | 'provider';
  readonly status?: number;

  constructor(code: BrevoEmailError['code'], status?: number) {
    super({
      configuration: 'Brevo email is not configured.',
      timeout: 'Brevo email request timed out.',
      network: 'Brevo email service could not be reached.',
      provider: `Brevo email request failed (HTTP ${status}).`,
    }[code]);
    this.name = 'BrevoEmailError';
    this.code = code;
    this.status = status;
  }
}

export async function sendBrevoEmail({ to, subject, html, text, replyTo }: BrevoEmail): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim();
  const bccEmails = (process.env.BREVO_BCC_EMAIL ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (
    !apiKey
    || !senderName
    || !z.email().safeParse(senderEmail).success
    || bccEmails.some((entry) => !z.email().safeParse(entry).success)
  ) {
    throw new BrevoEmailError('configuration');
  }
  const toLower = to.trim().toLowerCase();
  const bcc = [...new Map(
    bccEmails
      .filter((entry) => entry.toLowerCase() !== toLower)
      .map((entry) => [entry.toLowerCase(), { email: entry }]),
  ).values()];

  const signal = AbortSignal.timeout(5000);
  let response: Response;
  try {
    response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: to }],
        ...(bcc.length > 0 ? { bcc } : {}),
        subject, htmlContent: html, textContent: text,
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      }),
      signal,
      redirect: 'error',
    });
  } catch {
    throw new BrevoEmailError(signal.aborted ? 'timeout' : 'network');
  }
  // Provider response bodies can contain private message content; never expose them.
  if (!response.ok) throw new BrevoEmailError('provider', response.status);
}
