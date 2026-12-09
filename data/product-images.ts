export const maxProductImageBytes = 15 * 1024 * 1024;
export const productImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const maxCatalogImageEdge = 8192;
export const maxCatalogImagePixels = 36_000_000;

export type CatalogImage = {
  url: string;
  key: string;
  width: number;
  height: number;
  blurDataURL?: string;
  sha256: string;
};

export function productImage(record: { image?: CatalogImage | null; images?: readonly CatalogImage[] | null }) {
  return record.image ?? record.images?.[0];
}

export function isAnimatedPng(input: Uint8Array) {
  const data = new DataView(input.buffer, input.byteOffset, input.byteLength);
  for (let offset = 8; offset + 12 <= input.length;) {
    const type = data.getUint32(offset + 4);
    if (type === 0x6163544c) return true; // acTL
    if (type === 0x49444154) return false; // IDAT
    offset += data.getUint32(offset) + 12;
  }
  return false;
}
