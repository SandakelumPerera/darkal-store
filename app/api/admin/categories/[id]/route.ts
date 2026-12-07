import { NextResponse, type NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { adminUploadGuard, readAdminUploadForm } from '@/lib/admin-upload-guard';
import { isAdminRequest } from '@/lib/admin-user-auth';
import connectDB from '@/lib/mongodb';
import { deleteAdminCategory, saveAdminCategory } from '@/lib/admin-category-data';

type Context = { params: Promise<{ id: string }> };
async function mutate(request: NextRequest, context: Context, remove: boolean) {
  if (!await isAdminRequest(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'notFound' }, { status: 400 });
  try {
    await connectDB();
    if (remove) { await deleteAdminCategory(id); return NextResponse.json({ deleted: true }); }
    const rejected = await adminUploadGuard(request);
    if (rejected) return rejected;
    return NextResponse.json({ category: await saveAdminCategory(await readAdminUploadForm(request), id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error && ['notFound', 'invalidCode', 'invalidName', 'invalidStatus', 'invalidOrder', 'duplicateCode', 'oneImage', 'referenced'].includes(error.message) ? error.message : 'saveFailed' }, { status: 400 });
  }
}
export const PUT = (request: NextRequest, context: Context) => mutate(request, context, false);
export const DELETE = (request: NextRequest, context: Context) => mutate(request, context, true);
