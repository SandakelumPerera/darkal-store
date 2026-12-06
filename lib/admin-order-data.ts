import 'server-only';
import Order, { type OrderDocument } from '@/models/Order';
import { orderSnapshotSchema } from '@/lib/order-snapshot-validation';
import { AdminOrderError, adminOrderMutationSchema } from '@/lib/admin-order-validation';
import { orderActionTarget, type AdminOrder, type AdminOrderRow } from '@/data/admin-order';
import { enqueueOrderNotifications, processOrderNotifications } from '@/lib/notifications/service';
import type { AdminListQuery, AdminPage } from '@/data/admin-page';
import { literalSearch, normalizeAdminListQuery, pageBounds } from '@/lib/admin-list-query';
import { orderDateBounds } from '@/lib/admin-order-dates';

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
    statusHistory: (entry.statusHistory ?? []).map((event) => ({
      orderStatus: event.orderStatus, paymentStatus: event.paymentStatus,
      fulfillmentStatus: event.fulfillmentStatus, at: event.at.toISOString(), actor: event.actor,
    })),
  };
}

export async function listAdminOrders(input: AdminListQuery = {}): Promise<AdminPage<AdminOrderRow>> {
  const query = normalizeAdminListQuery(input);
  const filter: Record<string, unknown> = {};
  for (const key of ['orderStatus', 'paymentStatus'] as const) if (query[key]) filter[key] = query[key];
  if (query.method) filter['snapshot.quotation.fulfillment.method'] = query.method;
  const date = orderDateBounds(query.dateMode ?? 'all', query.startDate, query.endDate);
  if (date) filter.createdAt = date;
  if (query.search) {
    const pattern = literalSearch(query.search);
    filter.$or = ['reference', 'snapshot.customer.firstName', 'snapshot.customer.lastName'].map(key => ({ [key]: pattern }));
    (filter.$or as unknown[]).push({ $expr: { $regexMatch: {
      input: { $concat: [{ $ifNull: ['$snapshot.customer.firstName', ''] }, ' ', { $ifNull: ['$snapshot.customer.lastName', ''] }] },
      regex: pattern.source, options: 'i',
    } } });
  }
  const sortFields: Record<string, string> = { reference: 'reference', customer: 'snapshot.customer.firstName',
    createdAt: 'createdAt', method: 'snapshot.quotation.fulfillment.method', totalFils: 'snapshot.quotation.finalPayableTotalFils',
    orderStatus: 'orderStatus', paymentStatus: 'paymentStatus' };
  const field = sortFields[query.sortBy ?? 'createdAt'] ?? 'createdAt';
  const direction = query.sortDirection === 'asc' ? 1 : -1;
  const bounds = pageBounds(await Order.countDocuments(filter).readConcern('majority'), query.page, query.pageSize);
  const entries = await Order.find(filter).select(
    'reference snapshot.customer.firstName snapshot.customer.lastName snapshot.quotation.fulfillment.method '
    + 'snapshot.quotation.finalPayableTotalFils createdAt orderStatus paymentStatus',
  ).sort({ [field]: direction, _id: direction }).skip(bounds.skip).limit(query.pageSize).readConcern('majority');
  return { items: entries.map(serializeRow), total: bounds.total, page: bounds.page, pageCount: bounds.pageCount };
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
  const method = (current.snapshot as AdminOrder['snapshot']).quotation.fulfillment.method;
  const target = orderActionTarget(current.orderStatus, action, current.fulfillmentStatus, method);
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
    const event = action === 'ACCEPT' ? 'ACCEPTED' : action === 'CANCEL' ? 'CANCELLED'
      : action === 'COMPLETE' ? 'COMPLETED' : 'SHIPPED';
    const locale = updated.customerLocale === 'ar' ? 'ar' : 'en';
    await enqueueOrderNotifications(order, event, locale);
    await processOrderNotifications(order, locale);
  } catch (error) { console.error('Order notification queue unavailable.', error); }
  return order;
}
