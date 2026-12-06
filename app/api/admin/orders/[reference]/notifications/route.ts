import { NextResponse, type NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import OrderNotification from '@/models/OrderNotification';
import { adminOrderResponse, validateOrderReference } from '@/lib/admin-order-http';

type Context = { params: Promise<{ reference: string }> };
export function GET(request: NextRequest, { params }: Context) {
  return adminOrderResponse(request, async () => {
    const { reference } = await params;
    validateOrderReference(reference);
    await connectDB();
    const rows = await OrderNotification.find({ reference }).sort({ createdAt: -1 }).limit(30).lean();
    return NextResponse.json({ notifications: rows.map(row => ({
      key: row.key, event: row.event, channel: row.channel, recipientType: row.recipientType,
      status: row.status, attempts: row.attempts, lastFailure: row.lastFailure ?? null,
    })) });
  });
}
