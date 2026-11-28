import { NextResponse } from 'next/server';
import { getContactDetails } from '@/data/contact';

export async function GET() {
  return NextResponse.json(await getContactDetails(), { headers: { 'Cache-Control': 'no-store' } });
}
