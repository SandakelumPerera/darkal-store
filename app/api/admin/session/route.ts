import { type NextRequest, NextResponse } from 'next/server';

import { isAdminRequest } from '@/lib/admin-user-auth';

export async function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: await isAdminRequest(request) });
}
