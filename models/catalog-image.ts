import { Schema } from 'mongoose';
import type { CatalogImage } from '@/data/product-images';

export const catalogImageSchema = new Schema<CatalogImage>({
  url: { type: String, required: true },
  key: { type: String, required: true },
  width: { type: Number, required: true, min: 1, max: 1600 },
  height: { type: Number, required: true, min: 1, max: 1600 },
  blurDataURL: String,
  sha256: { type: String, required: true },
}, { _id: false });
