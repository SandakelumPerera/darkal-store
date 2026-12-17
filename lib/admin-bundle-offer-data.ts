import 'server-only';

import type { AdminBundleOffer, BundleItem, BundleOfferValues, BundlePricing, BundlePricingProduct } from '@/data/bundle-offer';
import BundleOffer, { type BundleOfferDocument } from '@/models/BundleOffer';
import Product from '@/models/Product';
import { calculateBundlePrice } from '@/utils/bundle-pricing';
import { BundleOfferError, validateOfferSchedule } from '@/lib/bundle-offer-validation';
import { saveCatalogImages } from '@/lib/catalog-image-storage';
import { allocateOfferCode, isDuplicateKey } from '@/lib/offer-code';

function readItems(entry: BundleOfferDocument): BundleItem[] {
  return entry.items.map(({ productId, optionKey, quantity }) => ({ productId: productId.toString(), optionKey, quantity }));
}

async function bundleProducts(items: readonly BundleItem[]) {
  const ids = [...new Set(items.map(({ productId }) => productId))];
  const products = ids.length ? await Product.find({ _id: { $in: ids } }).select('availability status available_options') : [];
  return new Map<string, BundlePricingProduct>(products.map((product) => [
    product.id,
    {
      availability: product.availability,
      status: product.status,
      available_options: Object.fromEntries(product.available_options),
    },
  ]));
}

function serialize(entry: BundleOfferDocument, items: BundleItem[], pricing: BundlePricing): AdminBundleOffer {
  return {
    type: 'bundle',
    _id: entry._id.toString(),
    code: entry.code,
    title: { en: entry.title.en, ar: entry.title.ar },
    description: { en: entry.description.en, ar: entry.description.ar },
    items,
    discountFils: entry.discountFils,
    expiresAt: entry.expiresAt?.toISOString() ?? null,
    startsAt: entry.startsAt?.toISOString() ?? null,
    isActive: entry.isActive,
    imageUrl: entry.image?.url ?? '',
    updatedAt: entry.updatedAt.toISOString(),
    pricing,
  };
}

export async function listBundleOffers() {
  const entries = await BundleOffer.find().sort({ createdAt: -1, _id: -1 });
  const items = entries.map(readItems);
  const products = await bundleProducts(items.flat());
  return entries.map((entry, index) => serialize(entry, items[index], calculateBundlePrice(items[index], entry.discountFils, products)));
}

async function findBundleOffer(id: string) {
  const entry = await BundleOffer.findById(id);
  if (!entry) throw new BundleOfferError('notFound', 404);
  return entry;
}

export async function getBundleOffer(id: string) {
  const entry = await findBundleOffer(id);
  const items = readItems(entry);
  return serialize(entry, items, calculateBundlePrice(items, entry.discountFils, await bundleProducts(items)));
}

async function validatePricing(values: BundleOfferValues) {
  const pricing = calculateBundlePrice(values.items, values.discountFils, await bundleProducts(values.items));
  if (pricing.issue) throw new BundleOfferError(pricing.issue);
  return pricing;
}

export async function createBundleOffer(values: BundleOfferValues, image: File, createId?: string) {
  if (createId && await BundleOffer.exists({ _id: createId })) return getBundleOffer(createId);
  const pricing = await validatePricing(values);
  await BundleOffer.init();
  let code = await allocateOfferCode();
  return saveCatalogImages({ files: [image] }, async ([stored]) => {
    for (let attempt = 0; ; attempt++) {
      const entry = new BundleOffer({ ...values, code, image: stored, ...(createId && { _id: createId }) });
      try {
        await entry.save();
        return serialize(entry, values.items, pricing);
      } catch (error) {
        if (!isDuplicateKey(error) || (error as { keyPattern?: { _id?: number } }).keyPattern?._id || attempt === 2) throw error;
        code = await allocateOfferCode();
      }
    }
  });
}

export async function updateBundleOffer(id: string, values: BundleOfferValues, image?: File) {
  const entry = await findBundleOffer(id);
  const now = new Date();
  const scheduleIssue = validateOfferSchedule(values, now.getTime(), {
    start: entry.startsAt,
    end: entry.expiresAt,
  });
  if (scheduleIssue) throw new BundleOfferError(scheduleIssue);
  const nextValues = values.startsAt === null ? { ...values, startsAt: now.toISOString() } : values;
  const pricing = await validatePricing(nextValues);
  if (!entry.image && !image) throw new BundleOfferError('imageRequired');
  return saveCatalogImages({ files: image ? [image] : [], current: entry.image ? [entry.image] : [],
    retained: !image && entry.image ? [entry.image.url] : [] }, async ([stored]) => {
    entry.set({ ...nextValues, image: stored });
    await entry.save();
    return serialize(entry, nextValues.items, pricing);
  });
}

export async function deleteBundleOffer(id: string) {
  if (!await BundleOffer.findByIdAndDelete(id)) throw new BundleOfferError('notFound', 404);
}
