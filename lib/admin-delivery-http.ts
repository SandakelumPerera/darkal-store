import 'server-only';
import mongoose from 'mongoose';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-user-auth';
import { DeliveryError } from '@/lib/delivery-validation';

export async function deliveryAdminResponse(request: NextRequest, action: () => Promise<NextResponse>) {
  const fail = (code: string, status: number) => NextResponse.json({ code, error: code }, { status });
  if (!await isAdminRequest(request)) return fail('unauthorized', 401);
  try {
    return await action();
  } catch (error) {
    if (error instanceof DeliveryError) return fail(error.code, error.status);
    if (error instanceof mongoose.Error.VersionError || error instanceof mongoose.Error.DocumentNotFoundError) {
      return fail('conflict', 409);
    }
    if (error instanceof Error && 'code' in error && error.code === 11000) return fail('duplicateIdentifier', 409);
    return fail('requestFailed', 500);
  }
}

export async function readDeliveryJson(request: NextRequest): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new DeliveryError('invalidRequest'); }
}

export function validateDeliveryId(id: string) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new DeliveryError('invalidId');
}
