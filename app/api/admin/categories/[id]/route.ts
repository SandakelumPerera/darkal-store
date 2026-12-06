import { NextResponse, type NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { isAdminRequest } from '@/lib/admin-user-auth';
import connectDB from '@/lib/mongodb';
import { deleteAdminCategory, saveAdminCategory } from '@/lib/admin-category-data';
import { invalidateCache } from '@/lib/cache-tags';

type Context = { params: Promise<{ id: string }> };
async function mutate(request: NextRequest, context: Context, remove: boolean) {
  if (!await isAdminRequest(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'notFound' }, { status: 400 });
  try {
    await connectDB();
    if (remove) { await deleteAdminCategory(id); invalidateCache('category'); return NextResponse.json({ deleted: true }); }
    const category = await saveAdminCategory(await request.formData(), id);
    invalidateCache('category');
    return NextResponse.json({ category });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'saveFailed' }, { status: 400 });
  }
}
export const PUT = (request: NextRequest, context: Context) => mutate(request, context, false);
export const DELETE = (request: NextRequest, context: Context) => mutate(request, context, true);
