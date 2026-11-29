import 'server-only';
import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const adminUserSchema = new Schema({
  username: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 128 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['OWNER', 'STAFF'], required: true },
  tokenVersion: { type: Number, default: 0, required: true, min: 0, validate: Number.isSafeInteger },
  isActive: { type: Boolean, default: true, required: true },
  lastLoginAt: { type: Date, default: null },
}, { timestamps: true });

type AdminUserFields = InferSchemaType<typeof adminUserSchema>;
export default (mongoose.models.AdminUser as Model<AdminUserFields> | undefined)
  ?? mongoose.model<AdminUserFields>('AdminUser', adminUserSchema);
