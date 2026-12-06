import 'server-only';
import mongoose, { Schema, type Model } from 'mongoose';

export type NotificationEvent = 'RECEIVED' | 'ACCEPTED' | 'SHIPPED' | 'CANCELLED' | 'COMPLETED';
export type NotificationChannel = 'email' | 'whatsapp';
export type NotificationRecord = {
  key: string; reference: string; event: NotificationEvent; channel: NotificationChannel;
  recipientType: 'admin' | 'customer'; destination: string; messageType: string;
  status: 'pending' | 'sending' | 'accepted' | 'delivered' | 'failed' | 'skipped';
  attempts: number; nextAttemptAt?: Date; leaseUntil?: Date;
  providerMessageId?: string; lastFailure?: string; acceptedAt?: Date; deliveredAt?: Date;
};
const schema = new Schema<NotificationRecord>({
  key: { type: String, required: true, unique: true },
  reference: { type: String, required: true, index: true },
  event: { type: String, enum: ['RECEIVED', 'ACCEPTED', 'SHIPPED', 'CANCELLED', 'COMPLETED'], required: true },
  channel: { type: String, enum: ['email', 'whatsapp'], required: true },
  recipientType: { type: String, enum: ['admin', 'customer'], required: true },
  destination: { type: String, required: true }, messageType: { type: String, required: true },
  status: { type: String, enum: ['pending', 'sending', 'accepted', 'delivered', 'failed', 'skipped'], default: 'pending' },
  attempts: { type: Number, default: 0 }, nextAttemptAt: Date, leaseUntil: Date,
  providerMessageId: String, lastFailure: String, acceptedAt: Date, deliveredAt: Date,
}, { timestamps: true });
schema.index({ status: 1, nextAttemptAt: 1 });
export default (mongoose.models.OrderNotification as Model<NotificationRecord> | undefined)
  ?? mongoose.model<NotificationRecord>('OrderNotification', schema);
