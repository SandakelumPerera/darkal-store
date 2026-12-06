import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import OrderNotification, { type NotificationEvent, type NotificationRecord } from '@/models/OrderNotification';
import Order from '@/models/Order';
import { BrevoEmailError, sendBrevoEmail } from '@/lib/email/brevo';
import { orderPlacedEmail, orderStatusEmail } from '@/lib/email/order-templates';
import { selectReceiptPromotion } from '@/lib/discount-receipt-promotion';
import { buildWhatsAppTemplate, sendWhatsApp, WhatsAppProviderError } from '@/lib/notifications/whatsapp';
import type { OrderSnapshot } from '@/lib/order-snapshot-validation';

type OrderView = { reference: string; snapshot: OrderSnapshot };
const phone = /^\+[1-9]\d{7,14}$/;
function notificationKey(reference: string, event: NotificationEvent, channel: string, recipient: string) {
  return createHash('sha256').update(`${reference}:${event}:${channel}:${recipient}`).digest('hex');
}
export function notificationRecipients(order: OrderView, event: NotificationEvent) {
  const result: Pick<NotificationRecord, 'channel' | 'recipientType' | 'destination'>[] = [];
  const adminEmail = process.env.ORDER_ADMIN_EMAIL?.trim() || process.env.CONTACT_RECIPIENT_EMAIL?.trim();
  const adminWhatsApp = process.env.WHATSAPP_ADMIN_RECIPIENT?.trim();
  if (event === 'RECEIVED') {
    if (adminEmail && z.email().safeParse(adminEmail).success) result.push({ channel: 'email', recipientType: 'admin', destination: adminEmail });
    else console.error('Order admin email notification unavailable: set ORDER_ADMIN_EMAIL.');
    if (adminWhatsApp && phone.test(adminWhatsApp)) result.push({ channel: 'whatsapp', recipientType: 'admin', destination: adminWhatsApp });
    else if (process.env.WHATSAPP_ENABLED === 'true') console.error('Order admin WhatsApp notification unavailable: set WHATSAPP_ADMIN_RECIPIENT.');
  }
  if (order.snapshot.emailOrderSummary && order.snapshot.customer.email)
    result.push({ channel: 'email', recipientType: 'customer', destination: order.snapshot.customer.email });
  if (order.snapshot.whatsappOrderUpdates && phone.test(order.snapshot.customer.mobile)
    && ['RECEIVED', 'ACCEPTED', 'SHIPPED', 'CANCELLED'].includes(event)
    && (event !== 'RECEIVED' || process.env.WHATSAPP_ORDER_RECEIVED_ENABLED === 'true'))
    result.push({ channel: 'whatsapp', recipientType: 'customer', destination: order.snapshot.customer.mobile });
  return result;
}

export async function enqueueOrderNotifications(order: OrderView, event: NotificationEvent, locale: 'en' | 'ar') {
  await OrderNotification.init();
  for (const recipient of notificationRecipients(order, event)) {
    const key = notificationKey(order.reference, event, recipient.channel, recipient.recipientType);
    const disabled = recipient.channel === 'whatsapp' && process.env.WHATSAPP_ENABLED !== 'true';
    try {
      await OrderNotification.updateOne({ key }, { $setOnInsert: {
        key, reference: order.reference, event, ...recipient,
        messageType: recipient.channel === 'whatsapp' ? `utility:${event}:${locale}` : `order:${event}:${locale}`,
        status: disabled ? 'skipped' : 'pending', attempts: 0,
        ...(disabled ? { lastFailure: 'WHATSAPP_DISABLED' } : {}),
      } }, { upsert: true });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  // Mark only after all recipient rows are durable. Repeated calls remain safe
  // because each notification has a unique event/channel/recipient key.
  await Order.updateOne({ reference: order.reference }, { $addToSet: { queuedNotificationEvents: event } });
}

export async function processOrderNotifications(order: OrderView, locale: 'en' | 'ar') {
  const pending = await OrderNotification.find({ reference: order.reference, status: 'pending',
    $or: [{ nextAttemptAt: { $exists: false } }, { nextAttemptAt: { $lte: new Date() } }] }).limit(10);
  for (const record of pending) {
    const claimed = await OrderNotification.findOneAndUpdate({ key: record.key, status: 'pending' },
      { $set: { status: 'sending', leaseUntil: new Date(Date.now() + 60_000) }, $inc: { attempts: 1 } }, { new: true });
    if (!claimed) continue;
    let providerMessageId: string | undefined;
    try {
      if (claimed.channel === 'whatsapp') {
        if (process.env.WHATSAPP_ENABLED !== 'true') {
          await OrderNotification.updateOne({ key: claimed.key }, { $set: { status: 'skipped', lastFailure: 'WHATSAPP_DISABLED' }, $unset: { leaseUntil: '' } });
          continue;
        }
        if (claimed.event === 'COMPLETED') throw new Error('No WhatsApp template is configured for completed orders.');
        const payload = buildWhatsAppTemplate(claimed.destination, claimed.event, order.reference, order.snapshot, locale, claimed.recipientType);
        providerMessageId = await sendWhatsApp(payload);
      } else {
        let promotion = null;
        if (claimed.event === 'RECEIVED' && claimed.recipientType === 'customer') {
          try { promotion = await selectReceiptPromotion(); }
          catch (error) { console.error('Receipt promotion lookup failed.', error); }
        }
        let email = claimed.event === 'RECEIVED' ? orderPlacedEmail(order, locale, promotion)
          : orderStatusEmail(order, claimed.event === 'ACCEPTED' ? 'CONFIRMED' : claimed.event, locale);
        if (claimed.recipientType === 'admin') {
          const contact = `${order.snapshot.customer.firstName} ${order.snapshot.customer.lastName}\n${order.snapshot.customer.mobile}\n${order.snapshot.customer.email ?? ''}`;
          const managementPath = `/${locale}/admin/orders/${encodeURIComponent(order.reference)}`;
          email = { ...email, subject: `New order ${order.reference}`, text: `${contact}\nManage: ${managementPath}\n\n${email.text}`,
            html: `<p>${contact.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!).replaceAll('\n', '<br>')}</p>${email.html}` };
        }
        await sendBrevoEmail({ to: claimed.destination, ...email });
      }
    } catch (error) {
      const attempts = claimed.attempts;
      // A timeout or network error can occur after provider acceptance. Leave it
      // terminal for an operator to inspect, rather than risk an automatic duplicate.
      const rejectedTemporarily = error instanceof BrevoEmailError
        ? error.code === 'provider' && (error.status === 429 || (error.status ?? 0) >= 500)
        : error instanceof WhatsAppProviderError && (error.status === 429 || error.status >= 500);
      await OrderNotification.updateOne({ key: claimed.key }, { $set: {
        status: rejectedTemporarily && attempts < 5 ? 'pending' : 'failed',
        nextAttemptAt: new Date(Date.now() + Math.min(3600_000, 30_000 * 2 ** attempts)),
        lastFailure: error instanceof Error ? error.message.slice(0, 250) : 'Unknown transport error',
      }, $unset: { leaseUntil: '' } });
      console.error('Order notification failed.', { key: claimed.key, event: claimed.event, channel: claimed.channel });
      continue;
    }
    // Keep a successful provider response out of the retry catch. If this write
    // fails, the row stays "sending" and requires an explicit inspection.
    await OrderNotification.updateOne({ key: claimed.key }, { $set: {
      status: 'accepted', acceptedAt: new Date(), ...(providerMessageId ? { providerMessageId } : {}),
    }, $unset: { leaseUntil: '' } });
  }
}
