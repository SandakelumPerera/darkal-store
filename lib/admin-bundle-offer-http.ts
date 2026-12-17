import 'server-only';

import mongoose from 'mongoose';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-user-auth';
import { adminUploadFailure, adminUploadGuard, readAdminUploadForm } from '@/lib/admin-upload-guard';
import { BundleOfferError, bundleOfferSchema, validateOfferSchedule } from '@/lib/bundle-offer-validation';
import { CatalogImageError } from '@/lib/image-processing';
import { isDuplicateKey } from '@/lib/offer-code';

function failure(code: string, status: number) {
  return NextResponse.json({ code, error: code }, { status });
}

export async function offerAdminResponse(request: NextRequest, action: () => Promise<NextResponse>) {
  if (!await isAdminRequest(request)) return failure('unauthorized', 401);
  if (request.method === 'POST' || request.method === 'PUT') {
    const rejected = await adminUploadGuard(request);
    if (rejected) return rejected;
  }
  try {
    return await action();
  } catch (error) {
    if (error instanceof BundleOfferError) return failure(error.code, error.status);
    if (error instanceof CatalogImageError) return adminUploadFailure(error, 'invalidRequest');
    if (error instanceof mongoose.Error.VersionError || error instanceof mongoose.Error.DocumentNotFoundError || isDuplicateKey(error)) {
      return failure('conflict', 409);
    }
    return failure('requestFailed', 500);
  }
}

export async function readOfferForm(
  request: NextRequest,
  { validateSchedule = true }: { validateSchedule?: boolean } = {},
) {
  let data: FormData;
  let input: unknown;
  try {
    data = await readAdminUploadForm(request);
    const raw = data.get('offer');
    if (typeof raw !== 'string') throw new Error();
    input = JSON.parse(raw);
  } catch {
    throw new BundleOfferError('invalidRequest');
  }

  const values = bundleOfferSchema.safeParse(input);
  if (!values.success) {
    const issue = values.error.issues[0];
    throw new BundleOfferError(issue.code === 'invalid_type' || issue.code === 'unrecognized_keys' ? 'invalidRequest' : issue.message);
  }

  const images = data.getAll('image');
  const now = new Date();
  if (validateSchedule) {
    const scheduleIssue = validateOfferSchedule(values.data, now.getTime());
    if (scheduleIssue) throw new BundleOfferError(scheduleIssue);
    if (values.data.startsAt === null) values.data.startsAt = now.toISOString();
  }
  if (!images.length) return { values: values.data };
  if (images.length !== 1 || !(images[0] instanceof File)) throw new BundleOfferError('imageInvalid');
  return { values: values.data, image: images[0] };
}

export function validateOfferId(id: string) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new BundleOfferError('notFound', 404);
}
