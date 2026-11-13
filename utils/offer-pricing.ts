type PricedItem = { product: { priceMinor: number }; quantity: number };

export function calculateOfferPrice(items: readonly PricedItem[], discountPercentage: number) {
  if (!Number.isFinite(discountPercentage) || discountPercentage < 0 || discountPercentage > 100) {
    throw new Error('Discount must be between 0 and 100.');
  }
  if (!items.length) throw new Error('An offer must contain products.');
  const originalPriceMinor = items.reduce((total, { product, quantity }) => {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || !Number.isSafeInteger(product.priceMinor) || product.priceMinor < 0) {
      throw new Error('Offer quantities and prices must be valid positive integers.');
    }
    return total + product.priceMinor * quantity;
  }, 0);
  if (!Number.isSafeInteger(originalPriceMinor)) throw new Error('Offer total is too large.');
  const reducedPriceMinor = Math.round(originalPriceMinor * (1 - discountPercentage / 100));
  return { originalPriceMinor, reducedPriceMinor };
}
