import 'server-only';
import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { fulfillmentStatuses, orderReferencePattern, orderStatuses, paymentStatuses } from '@/data/order';
import { newOrderSnapshotSchema, orderSnapshotSchema } from '@/lib/order-snapshot-validation';

const historySchema = new Schema({
  orderStatus: { type: String, enum: orderStatuses, required: true },
  fulfillmentStatus: { type: String, enum: fulfillmentStatuses, required: true },
  paymentStatus: { type: String, enum: paymentStatuses, required: true },
  at: { type: Date, required: true },
  actor: { type: String, enum: ['SYSTEM', 'ADMIN'], required: true },
}, { _id: false });

const orderSchema = new Schema({
  reference: { type: String, required: true, unique: true, immutable: true, match: orderReferencePattern },
  guestSessionHash: { type: String, required: true, immutable: true, select: false },
  idempotencyKeyHash: { type: String, required: true, immutable: true, select: false },
  requestHash: { type: String, required: true, immutable: true, select: false },
  customerLocale: { type: String, enum: ['en', 'ar'], default: 'en', immutable: true },
  snapshot: {
    type: Schema.Types.Mixed, required: true, immutable: true,
    validate(this: { isNew?: boolean }, value: unknown) {
      return (this.isNew ? newOrderSnapshotSchema : orderSnapshotSchema).safeParse(value).success;
    },
  },
  currency: { type: String, enum: ['JOD'], default: 'JOD', required: true, immutable: true },
  paymentMethod: { type: String, enum: ['COD'], default: 'COD', required: true, immutable: true },
  orderStatus: { type: String, enum: orderStatuses, default: 'PENDING', required: true },
  fulfillmentStatus: { type: String, enum: fulfillmentStatuses, default: 'UNFULFILLED', required: true },
  paymentStatus: { type: String, enum: paymentStatuses, default: 'UNPAID', required: true },
  statusHistory: { type: [historySchema], required: true },
  queuedNotificationEvents: { type: [String], default: [] },
}, { timestamps: true, optimisticConcurrency: true });

orderSchema.index({ guestSessionHash: 1, idempotencyKeyHash: 1 }, { unique: true });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1, _id: -1 });

orderSchema.pre('validate', function () {
  if (!this.isNew && this.isModified('snapshot')) this.invalidate('snapshot', 'Order snapshots are immutable.');
  if (!this.statusHistory.length) this.invalidate('statusHistory', 'Initial status history is required.');
});
const immutablePaths = ['snapshot', 'reference', 'guestSessionHash', 'idempotencyKeyHash', 'requestHash', 'currency', 'paymentMethod', 'customerLocale'];
orderSchema.pre(['replaceOne', 'findOneAndReplace'], function () {
  throw new Error('Order replacement is prohibited.');
});
orderSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate'], function () {
  const update = this.getUpdate();
  if (Array.isArray(update)) {
    throw new Error('Order replacement and pipeline updates are prohibited.');
  }
  const protectedPath = (path: string) => immutablePaths.some((root) => path === root || path.startsWith(root + '.'));
  for (const [operator, fields] of Object.entries(update ?? {})) {
    const paths = operator.startsWith('$') ? Object.keys(fields ?? {}) : [operator];
    if (paths.some(protectedPath)
      || (operator === '$rename' && Object.values(fields ?? {}).some((path) => protectedPath(String(path))))) {
      throw new Error('Order snapshots and identity are immutable.');
    }
  }
});

type OrderFields = InferSchemaType<typeof orderSchema>;
export type OrderDocument = mongoose.HydratedDocument<OrderFields>;
export default (mongoose.models.Order as Model<OrderFields> | undefined)
  ?? mongoose.model<OrderFields>('Order', orderSchema);
