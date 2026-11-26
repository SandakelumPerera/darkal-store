import 'server-only';
import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { validDeliveryFils } from '@/lib/delivery-validation';

const bilingual = (maxlength: number) => ({
  en: { type: String, trim: true, maxlength, default: '' },
  ar: { type: String, trim: true, maxlength, default: '' },
});
const settingsSchema = new Schema({
  _id: { type: String, enum: ['global'], default: 'global' },
  freeDeliveryEnabled: { type: Boolean, required: true, default: false },
  freeDeliveryThresholdFils: { type: Number, required: true, default: 0, validate: validDeliveryFils },
  pickupEnabled: { type: Boolean, required: true, default: false },
  pickupLocation: {
    name: bilingual(100),
    address: bilingual(500),
    instructions: bilingual(1000),
  },
}, { timestamps: true, optimisticConcurrency: true });

settingsSchema.pre('validate', function () {
  if (!this.pickupEnabled) return;
  for (const field of ['name', 'address'] as const) {
    for (const locale of ['en', 'ar'] as const) {
      if (!this.pickupLocation?.[field]?.[locale]?.trim()) {
        this.invalidate(`pickupLocation.${field}.${locale}`, 'pickupRequired');
      }
    }
  }
});

type SettingsFields = InferSchemaType<typeof settingsSchema>;
export default (mongoose.models.DeliverySettings as Model<SettingsFields> | undefined)
  ?? mongoose.model<SettingsFields>('DeliverySettings', settingsSchema);
