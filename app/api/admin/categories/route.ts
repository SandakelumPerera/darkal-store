import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-user-auth';
import connectDB from '@/lib/mongodb';
import { getCategories } from '@/lib/category-data';
import { saveAdminCategory } from '@/lib/admin-category-data';
import { invalidateCache } from '@/lib/cache-tags';

export async function GET(request: NextRequest) {
  if (!await isAdminRequest(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  return NextResponse.json({ categories: await getCategories() });
}
export async function POST(request: NextRequest) {
  if (!await isAdminRequest(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  try {
    await connectDB();
    const category = await saveAdminCategory(await request.formData());
    invalidateCache('category');
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'saveFailed' }, { status: 400 });
  }
}
