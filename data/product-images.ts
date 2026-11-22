export const maxProductImages = 3;
export const maxProductImageBytes = 5 * 1024 * 1024;
export const productImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export function isStoredProductImagePath(value: string) {
  return /^\/api\/product-images\/[a-zA-Z0-9._-]+$/.test(value)
    || /^\/uploads\/products\/[A-Z0-9-]+\/[A-Z0-9-]+-image-0[1-3]\.webp$/.test(value);
}
