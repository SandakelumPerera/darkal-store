import 'server-only';

import {
  isStoredProductImagePath,
  maxProductImages,
} from '@/data/product-images';
import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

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

const optionDiscountSchema = new Schema(
  {
    percentage: {
      type: Number,
      required: true,
      min: 1,
      max: 99,
      validate: Number.isInteger,
    },
    isActive: { type: Boolean, required: true },
    expiresAt: { type: Date, default: null },
    startsAt: { type: Date },
  },
  { _id: false },
);

optionDiscountSchema.pre('validate', function () {
  if (this.startsAt && this.expiresAt && this.expiresAt <= this.startsAt) {
    this.invalidate('expiresAt', 'Expiration must be after the start.');
  }
});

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

    optionDiscounts: {
      type: Map,
      of: optionDiscountSchema,
      default: undefined,
    },

    product_image_urls: {
      type: [String],
      default: [],
      validate: {
        validator: (urls: string[]) =>
          urls.length <= maxProductImages &&
          urls.every((value) => {
            if (isStoredProductImagePath(value)) return true;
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
    optimisticConcurrency: true,
    toJSON: { flattenMaps: true },
  },
);

productSchema.pre('validate', function () {
  for (const key of this.optionDiscounts?.keys() ?? []) {
    if (!this.available_options?.has(key))
      this.invalidate(
        'optionDiscounts',
        'Discount references an unknown option.',
      );
  }
});

type ProductFields = InferSchemaType<typeof productSchema>;
export type ProductDocument = HydratedDocument<ProductFields>;

// Next.js keeps the Mongoose model registry across development hot reloads.
// If this module is reloaded after adding a schema path, the old compiled model
// would otherwise keep strict-mode dropping that path from writes.
const cachedProductModel = mongoose.models.Product as
  | Model<ProductFields>
  | undefined;
if (cachedProductModel && !cachedProductModel.schema.path('optionDiscounts.$*.startsAt')) {
  mongoose.deleteModel('Product');
}

const Product =
  (mongoose.models.Product as Model<ProductFields> | undefined) ??
  mongoose.model<ProductFields>('Product', productSchema);

export default Product;
