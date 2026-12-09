import {
  adminUploadFailure,
  adminUploadGuard,
  readAdminUploadForm,
} from '@/lib/admin-upload-guard';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-user-auth';
import connectDB from '@/lib/mongodb';
import { getCategories } from '@/lib/category-data';
import { saveAdminCategory } from '@/lib/admin-category-data';
import { invalidateCache } from '@/lib/cache-tags';

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request)))
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  return NextResponse.json({ categories: await getCategories() });
}
export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request)))
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const rejected = await adminUploadGuard(request);
  if (rejected) return rejected;
  try {
    await connectDB();
    return NextResponse.json(
      { category: await saveAdminCategory(await readAdminUploadForm(request)) },
      { status: 201 },
    );
  } catch (error) {
    return adminUploadFailure(
      error,
      error instanceof Error &&
        ['invalidCode', 'duplicateCode', 'oneImage'].includes(error.message)
        ? error.message
        : 'saveFailed',
    );
  }
}
