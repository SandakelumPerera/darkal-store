import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-user-auth';
import connectDB from '@/lib/mongodb';
import OrderNotification from '@/models/OrderNotification';

type Context = { params: Promise<{ key: string }> };
// An explicit administrator action is required to retry a terminal failure or
// a stranded claim; normal processing never reclaims an ambiguous send.
export async function POST(request: NextRequest, { params }: Context) {
  if (!await isAdminRequest(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  const { key } = await params;
  if (!/^[a-f0-9]{64}$/.test(key)) return NextResponse.json({ error: 'Invalid key.' }, { status: 400 });
  await connectDB();
  const now = new Date();
  const record = await OrderNotification.findOneAndUpdate(
    {
      key,
      $or: [
        { status: 'failed' },
        { status: 'sending', $or: [{ leaseUntil: { $exists: false } }, { leaseUntil: { $lte: now } }] },
      ],
    },
    { $set: { status: 'pending', attempts: 0, nextAttemptAt: now }, $unset: { leaseUntil: '' } },
    { new: true },
  );
  if (!record) return NextResponse.json({ error: 'No retryable notification.' }, { status: 409 });
  return NextResponse.json({ key, status: record.status });
}
