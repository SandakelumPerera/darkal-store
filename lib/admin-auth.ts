import 'server-only';

import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE = process.env.NODE_ENV === 'production'
  ? '__Host-chat_spices_admin' : 'chat_spices_admin';
export const ADMIN_SESSION_TTL = 8 * 60 * 60;

const encoder = new TextEncoder();

function configuration() {
  const production = process.env.NODE_ENV === 'production';
  const secret = process.env.ADMIN_SESSION_SECRET || (production ? '' : 'local-development-admin-secret');
  if (production && encoder.encode(secret).byteLength < 32) return null;
  return { secret };
}

export type AdminSessionIdentity = { id: string; tokenVersion: number };

function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decode(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
}

function signingKey(secret: string) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function adminSessionToken(user: AdminSessionIdentity) {
  const config = configuration();
  if (!config) throw new Error('Admin authentication is not configured.');
  if (!/^[a-f0-9]{24}$/.test(user.id) || !Number.isSafeInteger(user.tokenVersion) || user.tokenVersion < 0) {
    throw new Error('Invalid admin session identity.');
  }
  const iat = Math.floor(Date.now() / 1000);
  const payload = encode(encoder.encode(JSON.stringify({ sub: user.id, tv: user.tokenVersion, iat, exp: iat + ADMIN_SESSION_TTL })));
  const signature = await crypto.subtle.sign('HMAC', await signingKey(config.secret), encoder.encode(payload));
  return `${payload}.${encode(new Uint8Array(signature))}`;
}

// Edge-safe signature verification. API authorization also checks the database user.
export async function readAdminSession(request: NextRequest): Promise<AdminSessionIdentity | null> {
  const config = configuration();
  if (!config) return null;
  const token = request.cookies.get(ADMIN_COOKIE)?.value ?? '';
  if (token.length > 4096 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  try {
    const [payload, signature] = token.split('.');
    const bytes = decode(signature);
    if (encode(bytes) !== signature || !await crypto.subtle.verify(
      'HMAC', await signingKey(config.secret), bytes, encoder.encode(payload),
    )) return null;
    const session = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(decode(payload)));
    const now = Math.floor(Date.now() / 1000);
    const valid = session !== null && typeof session === 'object'
      && typeof session.sub === 'string' && /^[a-f0-9]{24}$/.test(session.sub)
      && Number.isSafeInteger(session.tv) && session.tv >= 0
      && Number.isSafeInteger(session.iat) && Number.isSafeInteger(session.exp)
      && session.iat <= now && session.exp > now
      && session.exp - session.iat === ADMIN_SESSION_TTL;
    return valid ? { id: session.sub, tokenVersion: session.tv } : null;
  } catch {
    return null;
  }
}

export async function isAdminRequest(request: NextRequest) {
  return (await readAdminSession(request)) !== null;
}
