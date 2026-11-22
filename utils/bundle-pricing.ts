import type { BundleItem, BundlePricing, BundlePricingProduct } from '@/data/bundle-offer';

export function validBundleQuantity(quantity: number) {
  return Number.isSafeInteger(quantity) && quantity > 0;
}

export function validBundleDiscount(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function calculateBundlePrice(
  items: readonly BundleItem[],
  discountFils: number,
  products: ReadonlyMap<string, BundlePricingProduct>,
): BundlePricing {
  let regularFils = 0;
  let units = 0;
  for (const { productId, optionKey, quantity } of items) {
    if (!validBundleQuantity(quantity)) return { issue: 'quantityInvalid' };

    const product = products.get(productId);
    if (!product) return { issue: 'productMissing' };
    if (product.availability === false || product.status === false) return { issue: 'productUnavailable' };

    const options = product.available_options;
    if (!Object.hasOwn(options, optionKey)) return { issue: 'optionInvalid' };
    const originalPrice = options[optionKey];
    if (!Number.isSafeInteger(originalPrice) || originalPrice < 0) return { issue: 'optionInvalid' };

    regularFils += originalPrice * quantity;
    if (!Number.isSafeInteger(regularFils)) return { issue: 'totalInvalid' };
    units = Math.min(2, units + quantity);
  }

  if (units < 2) return { issue: 'unitsRequired' };
  if (!validBundleDiscount(discountFils)) return { issue: 'discountInvalid', regularFils };
  const finalFils = regularFils - discountFils;
  if (finalFils <= 0) return { issue: 'discountTooLarge', regularFils };
  return { regularFils, finalFils };
}
