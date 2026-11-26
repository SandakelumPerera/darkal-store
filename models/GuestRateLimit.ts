import 'server-only';
import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const rateLimitSchema = new Schema({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });
type RateLimitFields = InferSchemaType<typeof rateLimitSchema>;
export default (mongoose.models.GuestRateLimit as Model<RateLimitFields> | undefined)
  ?? mongoose.model<RateLimitFields>('GuestRateLimit', rateLimitSchema);
