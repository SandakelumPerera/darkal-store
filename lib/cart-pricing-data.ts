import 'server-only';
import { productImage } from '@/data/product-images';

import type { CartOffer, CartPricingData, CartProduct, CartQuotationRequest } from '@/data/cart-quotation';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import BundleOffer from '@/models/BundleOffer';
import DiscountCode from '@/models/DiscountCode';

export async function loadCartPricingData(request: CartQuotationRequest): Promise<CartPricingData> {
  await connectDB();
  const offerIds = [...new Set(request.items.flatMap((item) => item.type === 'bundle' ? [item.offerId] : []))];
  const [entries, code] = await Promise.all([
    offerIds.length ? BundleOffer.find({ _id: { $in: offerIds } })
      .select('items discountFils isActive startsAt expiresAt title image') : [],
    request.discountCode ? DiscountCode.findOne({ code: request.discountCode })
      .select('code type value minimumSubtotalFils isActive startsAt expiresAt') : null,
  ]);
  const offers = new Map<string, CartOffer>(entries.map((entry) => [
    entry._id.toString(), {
      items: entry.items.map((item) => ({
        productId: item.productId.toString(), optionKey: item.optionKey, quantity: item.quantity,
      })),
      discountFils: entry.discountFils, isActive: entry.isActive, startsAt: entry.startsAt ?? null, expiresAt: entry.expiresAt ?? null,
      presentation: {
        name: entry.title ? { en: entry.title.en, ar: entry.title.ar } : undefined, image: entry.image.url,
      },
    },
  ]));
  const productIds = [...new Set([
    ...request.items.flatMap((item) => item.type === 'product' ? [item.productId] : []),
    ...[...offers.values()].flatMap((offer) => offer.items.map((item) => item.productId)),
  ])];
  const records = productIds.length ? await Product.find({ _id: { $in: productIds } })
    .select('availability status available_options optionDiscounts name image images category') : [];
  const products = new Map<string, CartProduct>(records.map((entry) => [
    entry._id.toString(), {
      availability: entry.availability, status: entry.status,
      available_options: Object.fromEntries(entry.available_options ?? []),
      optionDiscounts: Object.fromEntries(entry.optionDiscounts ?? []),
      presentation: {
        name: entry.name ? { en: entry.name.en, ar: entry.name.ar } : undefined, image: productImage(entry)?.url,
        category: entry.category ? { en: entry.category.en, ar: entry.category.ar } : undefined,
      },
    },
  ]));
  for (const offer of offers.values()) {
    const categories = offer.items.map((item) => products.get(item.productId)?.presentation?.category);
    const category = categories[0];
    if (category && categories.every((entry) => entry?.en === category.en && entry?.ar === category.ar)) {
      offer.presentation = { ...offer.presentation, category };
    }
  }
  return {
    products, offers,
    discountCode: code ? {
      code: code.code, type: code.type, value: code.value, minimumSubtotalFils: code.minimumSubtotalFils,
      isActive: code.isActive, startsAt: code.startsAt ?? null, expiresAt: code.expiresAt,
    } : null,
  };
}
