import 'server-only';

import mongoose, { Schema, type InferSchemaType, type Model } from 'mongoose';

const localizedTextSchema = new Schema(
  {
    en: {
      type: String,
      required: true,
      trim: true,
    },
    ar: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false },
);

const optionalLocalizedTextSchema = new Schema(
  {
    en: { type: String, trim: true, default: '' },
    ar: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: {
      type: localizedTextSchema,
      required: true,
    },

    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 100,
    },

    description: {
      type: localizedTextSchema,
      required: true,
    },

    featured: {
      type: Boolean,
      default: false,
    },

    availability: {
      type: Boolean,
      default: true,
    },
    status: {
      type: Boolean,
      default: true,
    },

    // Keys are options such as "5g"; values are prices in minor units.
    available_options: {
      type: Map,
      of: {
        type: Number,
        required: true,
        min: 0,
        validate: {
          validator: Number.isSafeInteger,
          message: 'Price must be a safe integer in minor units',
        },
      },
      required: true,
      validate: {
        validator: (options: Map<string, number>) =>
          options instanceof Map &&
          options.size > 0 &&
          [...options.keys()].every((option) => option.trim().length > 0),
        message: 'Provide at least one option and price',
      },
    },

    product_image_urls: {
      type: [String],
      default: [],
      validate: {
        validator: (urls: string[]) =>
          urls.length <= 3 &&
          urls.every((value) => {
            if (/^\/api\/product-images\/[a-zA-Z0-9._-]+$/.test(value))
              return true;
            if (
              /^\/uploads\/products\/[A-Z0-9-]+\/[A-Z0-9-]+-image-0[1-3]\.webp$/.test(
                value,
              )
            )
              return true;
            try {
              const url = new URL(value);
              return ['http:', 'https:'].includes(url.protocol);
            } catch {
              return false;
            }
          }),
        message: 'Provide up to three valid product images',
      },
    },

    additional_notes: {
      type: optionalLocalizedTextSchema,
      required: false,
      default: undefined,
    },

    category: {
      type: localizedTextSchema,
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { flattenMaps: true },
  },
);

export type ProductDocument = InferSchemaType<typeof productSchema>;

const Product =
  (mongoose.models.Product as Model<ProductDocument> | undefined) ??
  mongoose.model<ProductDocument>('Product', productSchema);

export default Product;
