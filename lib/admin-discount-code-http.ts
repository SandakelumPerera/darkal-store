import 'server-only';

import mongoose from 'mongoose';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-user-auth';
import { DiscountCodeError } from '@/lib/discount-code-validation';

const errorMessages: Record<string, string> = {
  unauthorized: 'Unauthorized.',
  invalidRequest: 'Invalid request.',
  codeInvalid: 'Enter a discount code between 1 and 100 characters.',
  percentageInvalid: 'Enter a whole percentage from 1 to 100.',
  amountInvalid: 'Enter a positive amount in JOD fils.',
  subtotalInvalid: 'Enter a non-negative minimum subtotal in JOD fils.',
  expiryInvalid: 'Enter a valid expiration date and time.',
  expiryPast: 'Enter a future expiration date and time.',
  expiryLimit: 'The expiration is more than one calendar month after creation.',
  duplicateCode: 'This discount code already exists.',
  invalidId: 'Invalid discount code ID.',
  notFound: 'Discount code not found.',
  conflict: 'The discount code changed while you were editing it.',
  requestFailed: 'The discount code operation failed.',
};

function errorResponse(code: string, status: number) {
  return NextResponse.json({ code, error: errorMessages[code] ?? errorMessages.requestFailed }, { status });
}

export async function discountAdminResponse(request: NextRequest, action: () => Promise<NextResponse>) {
  if (!await isAdminRequest(request)) return errorResponse('unauthorized', 401);

  try {
    return await action();
  } catch (error) {
    if (error instanceof DiscountCodeError) return errorResponse(error.code, error.status);
    if (error instanceof mongoose.Error.VersionError || error instanceof mongoose.Error.DocumentNotFoundError) {
      return errorResponse('conflict', 409);
    }
    if (error instanceof Error && 'code' in error && error.code === 11000) {
      return errorResponse('duplicateCode', 409);
    }
    return errorResponse('requestFailed', 500);
  }
}

export async function readDiscountCodeJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new DiscountCodeError('invalidRequest');
  }
}

export function validateDiscountCodeId(id: string) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new DiscountCodeError('invalidId');
}
