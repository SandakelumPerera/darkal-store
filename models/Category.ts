import 'server-only';
import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';
import { normalizeCategoryCode } from '@/utils/category-code';
import { catalogImageSchema } from '@/models/catalog-image';

const schema = new Schema({
  name: {
    en: { type: String, required: true, trim: true, maxlength: 150 },
    ar: { type: String, required: true, trim: true, maxlength: 150 },
  },
  // Slugs are immutable public query values; changing names/codes keeps links valid.
  slug: { type: String, required: true, unique: true, immutable: true },
  code: { type: String, required: true, unique: true, set: normalizeCategoryCode },
  image: { type: catalogImageSchema, required: true },
  enabled: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0, min: 0, max: 9999, validate: Number.isSafeInteger },
  deleted: { type: Boolean, default: false },
}, { timestamps: true, optimisticConcurrency: true });

type Fields = InferSchemaType<typeof schema>;
export default (mongoose.models.Category as Model<Fields> | undefined) ?? mongoose.model<Fields>('Category', schema);
