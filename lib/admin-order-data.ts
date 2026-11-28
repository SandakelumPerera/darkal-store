import 'server-only';
import Order, { type OrderDocument } from '@/models/Order';
import { orderSnapshotSchema } from '@/lib/order-snapshot-validation';
import { AdminOrderError, adminOrderMutationSchema } from '@/lib/admin-order-validation';
import { orderActionTarget, type AdminOrder, type AdminOrderRow } from '@/data/admin-order';
import { BrevoEmailError, sendBrevoEmail } from '@/lib/email/brevo';
import { orderStatusEmail } from '@/lib/email/order-templates';

function serializeRow(entry: OrderDocument): AdminOrderRow {
  const snapshot = entry.snapshot as AdminOrder['snapshot'];
  return {
    reference: entry.reference,
    customer: { firstName: snapshot.customer.firstName, lastName: snapshot.customer.lastName },
    createdAt: entry.createdAt.toISOString(), method: snapshot.quotation.fulfillment.method,
    totalFils: snapshot.quotation.finalPayableTotalFils,
    orderStatus: entry.orderStatus, paymentStatus: entry.paymentStatus,
  };
}
function serializeOrder(entry: OrderDocument): AdminOrder {
  return {
    ...serializeRow(entry), snapshot: orderSnapshotSchema.parse(entry.snapshot),
    fulfillmentStatus: entry.fulfillmentStatus, currency: entry.currency, paymentMethod: entry.paymentMethod,
    revision: entry.__v ?? 0, updatedAt: entry.updatedAt.toISOString(),
    statusHistory: entry.statusHistory.map((event) => ({
      orderStatus: event.orderStatus, paymentStatus: event.paymentStatus,
      fulfillmentStatus: event.fulfillmentStatus, at: event.at.toISOString(), actor: event.actor,
    })),
  };
}

// Match the workspace's client-side DataTable pagination/filtering pattern, with a minimal projection.
export async function listAdminOrders() {
  const entries = await Order.find().select(
    'reference snapshot.customer.firstName snapshot.customer.lastName snapshot.quotation.fulfillment.method '
    + 'snapshot.quotation.finalPayableTotalFils createdAt orderStatus paymentStatus',
  ).sort({ createdAt: -1, _id: -1 }).readConcern('majority');
  return entries.map(serializeRow);
}
async function findOrder(reference: string) {
  const entry = await Order.findOne({ reference }).readConcern('majority');
  if (!entry) throw new AdminOrderError('notFound', 404);
  return entry;
}
export async function getAdminOrder(reference: string) {
  return serializeOrder(await findOrder(reference));
}
export async function transitionAdminOrder(reference: string, input: unknown) {
  const parsed = adminOrderMutationSchema.safeParse(input);
  if (!parsed.success) throw new AdminOrderError('invalidRequest');
  const { action, revision } = parsed.data;
  const current = await findOrder(reference);
  if ((current.__v ?? 0) !== revision) throw new AdminOrderError('conflict', 409);
  const target = orderActionTarget(current.orderStatus, action, current.fulfillmentStatus);
  if (!target) throw new AdminOrderError('invalidTransition', 409);
  const fulfillmentStatus = action === 'OUT_FOR_DELIVERY' ? 'OUT_FOR_DELIVERY' : current.fulfillmentStatus;
  const updated = await Order.findOneAndUpdate({
    _id: current._id, __v: revision, orderStatus: current.orderStatus,
    paymentStatus: current.paymentStatus, fulfillmentStatus: current.fulfillmentStatus,
  }, {
    $set: { orderStatus: target, ...(action === 'OUT_FOR_DELIVERY' ? { fulfillmentStatus } : {}) },
    $inc: { __v: 1 },
    $push: { statusHistory: {
      orderStatus: target, paymentStatus: current.paymentStatus,
      fulfillmentStatus, at: new Date(), actor: 'ADMIN',
    } },
  }, { returnDocument: 'after', runValidators: true, writeConcern: { w: 'majority' } });
  if (!updated) throw new AdminOrderError('conflict', 409);
  const order = serializeOrder(updated);
  try {
    await sendBrevoEmail({
      to: order.snapshot.customer.email,
      ...orderStatusEmail(order, action === 'ACCEPT' ? 'CONFIRMED' : action === 'COMPLETE' ? 'COMPLETED'
        : action === 'CANCEL' ? 'CANCELLED' : 'OUT_FOR_DELIVERY',
        updated.customerLocale === 'ar' ? 'ar' : 'en'),
    });
  } catch (error) {
    console.error('Order status email failed.', error instanceof BrevoEmailError ? error.code : 'emailBuildFailed');
  }
  return order;
}
