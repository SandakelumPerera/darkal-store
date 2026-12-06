import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-user-auth';
import { AdminOrderError, adminOrderReferenceSchema } from '@/lib/admin-order-validation';
import { orderResponseHeaders } from '@/lib/order-http';
import { AdminListQueryError } from '@/lib/admin-list-query';

export async function adminOrderResponse(request: NextRequest, action: () => Promise<unknown>) {
  const fail = (code: string, status: number) => NextResponse.json(
    { code, error: code }, { status, headers: orderResponseHeaders },
  );
  if (!await isAdminRequest(request)) return fail('unauthorized', 401);
  try {
    if (request.method !== 'GET') {
      // Defend authenticated cookie mutations against cross-origin requests.
      const expected = process.env.APP_ORIGIN ?? new URL(request.url).origin;
      if (request.headers.get('origin') !== expected || request.headers.get('sec-fetch-site') === 'cross-site') {
        throw new AdminOrderError('originRejected', 403);
      }
    }
    return NextResponse.json(await action(), { headers: orderResponseHeaders });
  } catch (error) {
    if (error instanceof AdminListQueryError) return fail(/date/i.test(error.message) ? 'invalidDateRange' : 'invalidRequest', 400);
    return error instanceof AdminOrderError ? fail(error.code, error.status) : fail('requestFailed', 500);
  }
}
export function validateOrderReference(reference: string) {
  if (!adminOrderReferenceSchema.safeParse(reference).success) throw new AdminOrderError('notFound', 404);
}
export async function readAdminOrderMutation(request: NextRequest) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new AdminOrderError('invalidRequest', 415);
  }
  const length = request.headers.get('content-length');
  if (length && (!/^\d+$/.test(length) || Number(length) > 1024)) throw new AdminOrderError('invalidRequest', 413);
  const reader = request.body?.getReader();
  if (!reader) throw new AdminOrderError('invalidRequest');
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 1024) { await reader.cancel(); throw new AdminOrderError('invalidRequest', 413); }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch (error) {
    if (error instanceof AdminOrderError) throw error;
    throw new AdminOrderError('invalidRequest');
  } finally { reader.releaseLock(); }
}
