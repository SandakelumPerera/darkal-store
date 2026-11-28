import 'server-only';

import { maxOfferImageBytes, offerImageUrl, type AdminBundleOffer, type BundleItem, type BundleOfferValues, type BundlePricing, type BundlePricingProduct } from '@/data/bundle-offer';
import BundleOffer, { type BundleOfferDocument } from '@/models/BundleOffer';
import Product from '@/models/Product';
import { calculateBundlePrice } from '@/utils/bundle-pricing';
import { BundleOfferError } from '@/lib/bundle-offer-validation';
import { processCatalogImage } from '@/lib/image-processing';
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
    imageUrl: entry.imageUrl,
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

async function processOfferImage(image: File) {
  const bytes = await processCatalogImage(image, 'jpeg').catch(() => { throw new BundleOfferError('imageInvalid'); });
  if (bytes.length > maxOfferImageBytes) throw new BundleOfferError('imageTooLarge');
  return bytes;
}

export async function createBundleOffer(values: BundleOfferValues, image: File) {
  const pricing = await validatePricing(values);
  const imageBytes = await processOfferImage(image);
  await BundleOffer.init();
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = await allocateOfferCode();
    const entry = new BundleOffer({ ...values, code, imageUrl: offerImageUrl(code), imageBytes });
    try {
      await entry.save();
      return serialize(entry, values.items, pricing);
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  }
  throw new BundleOfferError('conflict', 409);
}

export async function updateBundleOffer(id: string, values: BundleOfferValues, image?: File) {
  const entry = await findBundleOffer(id);
  const pricing = await validatePricing(values);
  entry.set(values);
  if (image) entry.imageBytes = await processOfferImage(image);
  await entry.save();
  return serialize(entry, values.items, pricing);
}

export async function deleteBundleOffer(id: string) {
  if (!await BundleOffer.findByIdAndDelete(id)) throw new BundleOfferError('notFound', 404);
}

export async function getBundleOfferImage(code: string) {
  const entry = await BundleOffer.findOne({ code }).select('code +imageBytes');
  return entry?.imageBytes;
}
