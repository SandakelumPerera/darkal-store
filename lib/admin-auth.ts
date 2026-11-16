import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE = 'chat_spices_admin';

const username = process.env.ADMIN_USERNAME ?? 'admin';
const password = process.env.ADMIN_PASSWORD ?? 'admin';
const secret = process.env.ADMIN_SESSION_SECRET ?? 'local-development-admin-secret';

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function credentialsAreValid(candidateUsername: string, candidatePassword: string) {
  return safeEqual(candidateUsername, username) && safeEqual(candidatePassword, password);
}

export function adminSessionToken() {
  return createHmac('sha256', secret).update(`admin:${username}`).digest('hex');
}

export function isAdminRequest(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE)?.value ?? '';
  return safeEqual(token, adminSessionToken());
}
