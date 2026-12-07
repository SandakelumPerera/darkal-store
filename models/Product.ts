import 'server-only';
import { maxProductNameLength, maxProductDescriptionLength, maxProductNotesLength } from '@/data/product-limits';

import {
  isStoredProductImagePath,
  maxProductImages,
} from '@/data/product-images';
import { optionMap, storeOptionMap, storeDiscounts, validPrices, validDiscounts } from '@/lib/option-map';
import type { IOptionDiscount } from '@/utils/option-pricing';
import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';

const localizedText = (maxlength: number) => new Schema(
  {
    en: {
      type: String,
      required: true,
      trim: true,
      maxlength,
    },
    ar: {
      type: String,
      required: true,
      trim: true,
      maxlength,
    },
  },
  { _id: false },
);

const optionalLocalizedTextSchema = new Schema(
  {
    en: { type: String, trim: true, maxlength: maxProductNotesLength, default: '' },
    ar: { type: String, trim: true, maxlength: maxProductNotesLength, default: '' },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: {
      type: localizedText(maxProductNameLength),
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
      type: localizedText(maxProductDescriptionLength),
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
      type: Schema.Types.Mixed,
      required: true,
      get: (value: Record<string, number>) => optionMap(value),
      set: storeOptionMap,
      validate: { validator: validPrices, message: 'Provide at least one valid option and integer minor-unit price' },
    },
    optionDiscounts: {
      type: Schema.Types.Mixed,
      default: undefined,
      get: (value: Record<string, IOptionDiscount>) => optionMap(value),
      set: storeDiscounts,
      validate: { validator: validDiscounts, message: 'Invalid option discount or schedule' },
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

    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', index: true },
    category: {
      type: localizedText(maxProductNameLength),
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
  for (const key of optionMap(this.optionDiscounts as Record<string, IOptionDiscount>)?.keys() ?? []) {
    if (!optionMap(this.available_options as Record<string, number>)?.has(key))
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
if (cachedProductModel && (!cachedProductModel.schema.path('categoryId') || cachedProductModel.schema.path('available_options').instance !== 'Mixed')) {
  mongoose.deleteModel('Product');
}

const Product =
  (mongoose.models.Product as Model<ProductFields> | undefined) ??
  mongoose.model<ProductFields>('Product', productSchema);

export default Product;
