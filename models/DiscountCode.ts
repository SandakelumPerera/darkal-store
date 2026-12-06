import 'server-only';

import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';
import { discountCodeMaxLength, discountCodeTypes } from '@/data/discount-code';
import {
  defaultDiscountExpiry,
  maximumDiscountExpiry,
  validDiscountValue,
  validMinimumSubtotal,
} from '@/utils/discount-code';

const discountCodeSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: discountCodeMaxLength,
    },
    description: { type: new Schema({
      en: { type: String, required: true, trim: true, maxlength: 400 },
      ar: { type: String, required: true, trim: true, maxlength: 400 },
    }, { _id: false }), required: true },
    showInOrderReceipt: { type: Boolean, required: true, default: false },
    type: { type: String, required: true, enum: discountCodeTypes },
    value: { type: Number, required: true },
    minimumSubtotalFils: {
      type: Number,
      required: true,
      default: 0,
      validate: validMinimumSubtotal,
    },
    isActive: { type: Boolean, required: true, default: true },
    startsAt: { type: Date, default: null },
    createdAt: {
      type: Date,
      required: true,
      immutable: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      default(this: { createdAt: Date }) {
        return defaultDiscountExpiry(this.createdAt);
      },
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);

discountCodeSchema.pre('validate', function () {
  if (this.startsAt && this.expiresAt && this.expiresAt <= this.startsAt) {
    this.invalidate('expiresAt', 'Expiration must be after the start.');
  }
  if (!validDiscountValue(this.type, this.value))
    this.invalidate('value', 'Invalid discount value.');
  if (
    this.expiresAt &&
    this.createdAt &&
    (this.expiresAt <= this.createdAt ||
      this.expiresAt > maximumDiscountExpiry(this.createdAt))
  )
    this.invalidate('expiresAt', 'Expiration is outside the validity window.');
});

type DiscountCodeFields = InferSchemaType<typeof discountCodeSchema>;
export type DiscountCodeDocument = HydratedDocument<DiscountCodeFields>;

if (mongoose.models.DiscountCode && !mongoose.models.DiscountCode.schema.path('showInOrderReceipt')) mongoose.deleteModel('DiscountCode');

const DiscountCode =
  (mongoose.models.DiscountCode as Model<DiscountCodeFields> | undefined) ??
  mongoose.model<DiscountCodeFields>('DiscountCode', discountCodeSchema);

export default DiscountCode;
