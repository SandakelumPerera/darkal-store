import 'server-only';

import mongoose, {
  Schema,
  type HydratedDocument,
  type InferSchemaType,
  type Model,
} from 'mongoose';
import {
  maxBundleLines,
  maxOfferImageBytes,
  offerCodePattern,
  offerImageUrl,
} from '@/data/bundle-offer';
import {
  validBundleDiscount,
  validBundleQuantity,
} from '@/utils/bundle-pricing';

const localizedText = (maxlength: number) =>
  new Schema(
    {
      en: { type: String, required: true, trim: true, maxlength },
      ar: { type: String, required: true, trim: true, maxlength },
    },
    { _id: false },
  );

const bundleItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    optionKey: { type: String, required: true },
    quantity: { type: Number, required: true, validate: validBundleQuantity },
  },
  { _id: false },
);

const bundleOfferSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      match: offerCodePattern,
    },
    title: { type: localizedText(200), required: true },
    description: { type: localizedText(4000), required: true },
    items: {
      type: [bundleItemSchema],
      required: true,
      validate: (items: { quantity: number }[]) =>
        items.length <= maxBundleLines &&
        (items.length >= 2 || items.some(({ quantity }) => quantity >= 2)),
    },
    discountFils: {
      type: Number,
      required: true,
      validate: validBundleDiscount,
    },
    imageUrl: { type: String, required: true, immutable: true },
    imageBytes: {
      type: Buffer,
      required: true,
      select: false,
      validate: (value: Buffer) =>
        value.length > 0 && value.length <= maxOfferImageBytes,
    },
    expiresAt: { type: Date, default: null },
    startsAt: { type: Date, default: null },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true, optimisticConcurrency: true },
);

bundleOfferSchema.pre('validate', function () {
  if (this.startsAt && this.expiresAt && this.expiresAt <= this.startsAt) {
    this.invalidate('expiresAt', 'Expiration must be after the start.');
  }
  if (this.imageUrl !== offerImageUrl(this.code))
    this.invalidate('imageUrl', 'Image URL must match the offer code.');
});

type BundleOfferFields = InferSchemaType<typeof bundleOfferSchema>;
export type BundleOfferDocument = HydratedDocument<BundleOfferFields>;

if (mongoose.models.BundleOffer && !mongoose.models.BundleOffer.schema.path('startsAt')) mongoose.deleteModel('BundleOffer');

const BundleOffer =
  (mongoose.models.BundleOffer as Model<BundleOfferFields> | undefined) ??
  mongoose.model<BundleOfferFields>('BundleOffer', bundleOfferSchema);

export default BundleOffer;
