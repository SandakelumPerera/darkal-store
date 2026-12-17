import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import OrderNotification, { type NotificationEvent } from '@/models/OrderNotification';
import Order from '@/models/Order';
import { orderSnapshotSchema } from '@/lib/order-snapshot-validation';
import { enqueueOrderNotifications, processOrderNotifications } from '@/lib/notifications/service';

export async function POST(request: Request) {
  const secret = process.env.NOTIFICATION_WORKER_SECRET;
  const authHeader = request.headers.get('authorization') ?? '';
  const submitted = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length) : '';
  if (!secret || !submitted || Buffer.byteLength(secret) !== Buffer.byteLength(submitted)
    || !timingSafeEqual(Buffer.from(secret), Buffer.from(submitted)))
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  await connectDB();
  // Recover the gap between a persisted order transition and outbox creation.
  // The deployment cutover prevents messages for historical orders.
  const cutover = process.env.NOTIFICATION_CUTOVER_AT;
  if (cutover && !Number.isNaN(Date.parse(cutover))) {
    const events: [NotificationEvent, 'CONFIRMED' | 'SHIPPED' | 'CANCELLED' | 'COMPLETED' | null][] = [
      ['RECEIVED', null], ['ACCEPTED', 'CONFIRMED'], ['SHIPPED', 'SHIPPED'],
      ['CANCELLED', 'CANCELLED'], ['COMPLETED', 'COMPLETED'],
    ];
    for (const [event, status] of events) {
      const orders = await Order.find({ createdAt: { $gte: new Date(cutover) },
        queuedNotificationEvents: { $ne: event },
        ...(status ? { 'statusHistory.orderStatus': status } : {}),
      }).sort({ createdAt: 1 }).limit(30);
      for (const order of orders) {
        try {
          await enqueueOrderNotifications({ reference: order.reference, snapshot: orderSnapshotSchema.parse(order.snapshot) },
            event, order.customerLocale === 'ar' ? 'ar' : 'en');
        } catch (error) { console.error('Order notification recovery failed.', { reference: order.reference, event, error }); }
      }
    }
  }
  const pending = await OrderNotification.find({ status: 'pending',
    $or: [{ nextAttemptAt: { $exists: false } }, { nextAttemptAt: { $lte: new Date() } }] }).limit(30);
  const references = [...new Set(pending.map(record => record.reference))];
  for (const reference of references) {
    try {
      const order = await Order.findOne({ reference });
      if (!order) {
        await OrderNotification.updateMany(
          { reference, status: 'pending' },
          { $set: { status: 'failed', lastFailure: 'Order not found.' } },
        );
        continue;
      }
      await processOrderNotifications(
        { reference, snapshot: orderSnapshotSchema.parse(order.snapshot) },
        order.customerLocale === 'ar' ? 'ar' : 'en',
      );
    } catch (error) {
      console.error('Order notification processing failed.', { reference, error });
    }
  }
  return NextResponse.json({ processedOrders: references.length });
}
