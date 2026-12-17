import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { ADMIN_COOKIE, ADMIN_SESSION_TTL, adminSessionToken } from '@/lib/admin-auth';
import { authenticateAdmin, getAdminUser } from '@/lib/admin-user-auth';
import AdminUser from '@/models/AdminUser';
import { consumeGuestLimit, guestNetworkIdentity } from '@/lib/guest-order-rate-limit';
import { OrderApiError } from '@/lib/order-errors';

export async function POST(request: NextRequest) {
  try {
    await consumeGuestLimit('admin-login-network', guestNetworkIdentity(request), 10, 15 * 60 * 1000);
  } catch (error) {
    const limited = error instanceof OrderApiError && error.status === 429;
    return NextResponse.json({ error: limited ? 'Too many login attempts. Please try again later.' : 'Login is unavailable.' }, {
      status: limited ? 429 : 503,
      headers: limited ? { 'Retry-After': String(error.retryAfter ?? 1) } : {},
    });
  }
  let body: { username?: unknown; password?: unknown };
  try {
    body = z.object({ username: z.string().max(128), password: z.string().max(1024) }).parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (
    !body || typeof body.username !== 'string' ||
    typeof body.password !== 'string'
  ) {
    return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 });
  }

  try {
    const user = await authenticateAdmin(body.username, body.password);
    if (!user) return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 });
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(ADMIN_COOKIE, await adminSessionToken({ id: user._id.toString(), tokenVersion: user.tokenVersion }), {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: ADMIN_SESSION_TTL,
    });
    return response;
  } catch {
    return NextResponse.json({ error: 'Login is unavailable.' }, { status: 503 });
  }
}

export async function DELETE(request?: NextRequest) {
  if (request) {
    try {
      const user = await getAdminUser(request);
      if (user) {
        await AdminUser.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
      }
    } catch {
      // Clear the client cookie even if server-side revocation encounters a transient error.
    }
  }
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_COOKIE, '', {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 0,
  });
  return response;
}
