import 'server-only';
import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { readAdminSession } from '@/lib/admin-auth';
import { consumeGuestLimit } from '@/lib/guest-order-rate-limit';
import { OrderApiError } from '@/lib/order-errors';
import { CatalogImageError } from '@/lib/image-processing';

const maxUploadBodyBytes = 16 * 1024 * 1024;

export function adminUploadFailure(error: unknown, fallback: string) {
  const code = error instanceof CatalogImageError ? error.code : fallback;
  return NextResponse.json({ code, error: code }, { status: code === 'imageStorageFailed' ? 503 : 400 });
}

export async function catalogCreateId(request: NextRequest, kind: 'product' | 'offer') {
  const key = request.headers.get('idempotency-key');
  if (!key || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(key)) return undefined;
  const session = await readAdminSession(request);
  if (!session) return undefined;
  return createHash('sha256').update(`${kind}:${session.id}:${key.toLowerCase()}`).digest('hex').slice(0, 24);
}

export async function readAdminUploadForm(request: NextRequest) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data;') || !request.body) {
    throw new Error('Invalid upload request.');
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxUploadBodyBytes) {
        await reader.cancel();
        throw new Error('Upload request too large.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = Buffer.concat(chunks, length);
  return new Response(body, { headers: { 'Content-Type': request.headers.get('content-type')! } }).formData();
}

// Call after database-backed authorization and before reading multipart bodies.
export async function adminUploadGuard(request: NextRequest) {
  try {
    const session = await readAdminSession(request);
    if (!session) return NextResponse.json({ code: 'unauthorized' }, { status: 401 });
    await consumeGuestLimit('admin-upload', session.id, 30, 10 * 60 * 1000);
    const length = Number(request.headers.get('content-length'));
    if (Number.isFinite(length) && length > maxUploadBodyBytes) {
      return NextResponse.json({ code: 'invalidRequest', error: 'invalidRequest' }, { status: 413 });
    }
    return null;
  } catch (error) {
    const limited = error instanceof OrderApiError && error.status === 429;
    const code = limited ? 'rateLimited' : 'requestFailed';
    return NextResponse.json({ code, error: code }, {
      status: limited ? 429 : 503,
      headers: limited ? { 'Retry-After': String(error.retryAfter ?? 1) } : {},
    });
  }
}
