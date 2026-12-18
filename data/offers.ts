import 'server-only';
import { productImage } from '@/data/product-images';

import connectDB, { withDatabaseFallback } from '@/lib/mongodb';
import BundleOffer from '@/models/BundleOffer';
import ProductModel from '@/models/Product';
import { calculateBundlePrice } from '@/utils/bundle-pricing';
import type { Offer } from './types';

async function readOffers(filter: Record<string, unknown> = {}): Promise<Offer[]> {
  return withDatabaseFallback(async () => {
    await connectDB();
  const entries = await BundleOffer.find({
    ...filter,
    isActive: true,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    $and: [{ $or: [{ startsAt: null }, { startsAt: { $lte: new Date() } }] }],
  }).sort({ createdAt: -1, _id: -1 });
  const ids = [...new Set(entries.flatMap(entry => entry.items.map(item => item.productId.toString())))];
  if (!ids.length) return [];
  const records = await ProductModel.find({ _id: { $in: ids } })
    .select('name availability status available_options image images');
  const products = new Map(records.map(product => [product._id.toString(), product]));
  const pricingProducts = new Map(records.map(product => [product._id.toString(), {
    availability: product.availability,
    status: product.status,
    available_options: Object.fromEntries(product.available_options),
  }]));

  return entries.flatMap(entry => {
    if (entry.startsAt && entry.startsAt.getTime() > Date.now()) return [];
    const items = entry.items.map(item => ({
      productId: item.productId.toString(), optionKey: item.optionKey, quantity: item.quantity,
    }));
    const pricing = calculateBundlePrice(items, entry.discountFils, pricingProducts);
    if (pricing.issue) return [];
    return [{
      _id: entry._id.toString(),
      type: 'bundle' as const,
      title: { en: entry.title.en, ar: entry.title.ar },
      description: { en: entry.description.en, ar: entry.description.ar },
      productImage: entry.image.url,
      imageBlurDataURL: entry.image.blurDataURL,
      expiresAt: entry.expiresAt?.toISOString() ?? null,
      originalPriceMinor: pricing.regularFils,
      reducedPriceMinor: pricing.finalFils,
      discountPercentage: entry.discountFils / pricing.regularFils * 100,
      items: items.map(({ productId, optionKey, quantity }) => {
        // Successful pricing guarantees the product and selected option exist.
        const product = products.get(productId)!;
        return {
          optionKey, quantity,
          product: {
            _id: productId,
            name: { en: product.name.en, ar: product.name.ar },
            image: productImage(product)?.url ?? entry.image.url,
            priceMinor: product.available_options.get(optionKey)!,
            currency: 'JOD' as const,
          },
        };
      }),
    }];
  });
  }, [], 'readOffers');
}

export async function getOffers(): Promise<Offer[]> {
  return readOffers();
}

export async function getOfferById(id: string): Promise<Offer | undefined> {
  if (!/^[a-f\d]{24}$/i.test(id)) return undefined;
  return (await readOffers({ _id: id }))[0];
}

export async function getOfferByCode(code: string): Promise<Offer | undefined> {
  return (await readOffers({ code }))[0];
}
