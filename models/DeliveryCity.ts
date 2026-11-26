import 'server-only';
import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { validDeliveryFils } from '@/lib/delivery-validation';

const citySchema = new Schema({
  identifier: {
    type: String, required: true, unique: true, immutable: true, trim: true,
    lowercase: true, maxlength: 64, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  },
  name: {
    en: { type: String, required: true, trim: true, maxlength: 100 },
    ar: { type: String, required: true, trim: true, maxlength: 100 },
  },
  feeFils: { type: Number, required: true, validate: validDeliveryFils },
  isActive: { type: Boolean, required: true, default: true },
}, { timestamps: true, optimisticConcurrency: true });

type CityFields = InferSchemaType<typeof citySchema>;
export default (mongoose.models.DeliveryCity as Model<CityFields> | undefined)
  ?? mongoose.model<CityFields>('DeliveryCity', citySchema);
