import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import AdminUser from '@/models/AdminUser';
import { getAdminUser } from '@/lib/admin-user-auth';
import { ADMIN_COOKIE, ADMIN_SESSION_TTL, adminSessionToken } from '@/lib/admin-auth';
import { hashAdminPassword, verifyAdminPassword } from '@/lib/admin-password';
import { consumeGuestLimit } from '@/lib/guest-order-rate-limit';
import { OrderApiError } from '@/lib/order-errors';

export async function POST(request: NextRequest) {
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
  try {
    const user = await getAdminUser(request);
    if (!user) return fail('Unauthorized.', 401);
    if (request.headers.get('origin') !== (process.env.APP_ORIGIN ?? request.nextUrl.origin)
      || request.headers.get('sec-fetch-site') === 'cross-site') return fail('Invalid origin.', 403);
    await consumeGuestLimit('admin-password', user._id.toString(), 10, 15 * 60 * 1000);
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return fail('Invalid request.', 415);
    let body;
    try {
      body = z.object({ currentPassword: z.string().max(1024), newPassword: z.string().min(12).max(1024) }).parse(await request.json());
    } catch { return fail('Invalid request.', 400); }
    if (!body || typeof body.currentPassword !== 'string' || typeof body.newPassword !== 'string'
      || body.newPassword.length < 12 || new TextEncoder().encode(body.newPassword).byteLength > 1024) {
      return fail('Use a new password of at least 12 characters (maximum 1024 bytes).', 400);
    }
    const credentials = await AdminUser.findOne({ _id: user._id, isActive: true, tokenVersion: user.tokenVersion }).select('+passwordHash');
    if (!credentials || !await verifyAdminPassword(body.currentPassword, credentials.passwordHash)) {
      return fail('Current password is incorrect.', 400);
    }
    // Prepare the cookie before writing so invalid signing configuration cannot change the password.
    const token = await adminSessionToken({ id: user._id.toString(), tokenVersion: user.tokenVersion + 1 });
    const updated = await AdminUser.findOneAndUpdate({ _id: user._id, isActive: true,
      tokenVersion: user.tokenVersion, passwordHash: credentials.passwordHash }, {
      $set: { passwordHash: await hashAdminPassword(body.newPassword) }, $inc: { tokenVersion: 1 },
    }, { returnDocument: 'after', runValidators: true });
    if (!updated) return fail('Account changed. Please sign in again.', 409);
    const response = NextResponse.json({ success: true });
    response.cookies.set(ADMIN_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict', path: '/', maxAge: ADMIN_SESSION_TTL });
    return response;
  } catch (error) {
    if (error instanceof OrderApiError && error.status === 429) {
      return NextResponse.json({ error: 'Too many attempts. Please try again later.' }, {
        status: 429, headers: { 'Retry-After': String(error.retryAfter ?? 1) },
      });
    }
    return fail('Password change is unavailable.', 503);
  }
}
