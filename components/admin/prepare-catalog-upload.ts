import { isAnimatedPng, maxCatalogImageEdge, maxCatalogImagePixels, maxProductImageBytes, productImageTypes } from '@/data/product-images';

const prepared = new WeakMap<File, Promise<File>>();
const jpegFrameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

export type CatalogCreateAttempt = { key: string; details: string; files: readonly File[] };

export function catalogCreateAttempt(previous: CatalogCreateAttempt | null, details: string, files: readonly File[]) {
  if (previous?.details === details && previous.files.length === files.length
    && previous.files.every((file, index) => file === files[index])) return previous;
  return { key: crypto.randomUUID(), details, files };
}

function stillImageDimensions(buffer: ArrayBuffer, type: string) {
  const bytes = new Uint8Array(buffer);
  const header = new DataView(buffer);
  if (type === 'image/png') {
    if (header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a || isAnimatedPng(bytes)) return;
    return [header.getUint32(16), header.getUint32(20)];
  }
  if (type === 'image/webp') {
    if (header.getUint32(0) !== 0x52494646 || header.getUint32(8) !== 0x57454250) return;
    switch (header.getUint32(12)) {
      case 0x56503858: // VP8X
        if (bytes[20] & 2) return;
        return [(header.getUint32(23, true) >>> 8) + 1, (header.getUint32(26, true) >>> 8) + 1];
      case 0x56503820: // VP8
        return [header.getUint16(26, true) & 0x3fff, header.getUint16(28, true) & 0x3fff];
      case 0x5650384c: { // VP8L
        const dimensions = header.getUint32(21, true);
        return [(dimensions & 0x3fff) + 1, ((dimensions >>> 14) & 0x3fff) + 1];
      }
    }
    return;
  }
  if (header.getUint16(0) !== 0xffd8 || header.getUint16(buffer.byteLength - 2) !== 0xffd9) return;
  for (let offset = 2; offset + 8 < buffer.byteLength && bytes[offset] === 0xff;) {
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    const size = header.getUint16(offset);
    if (size < 2 || offset + size > buffer.byteLength || marker === 0xda) return;
    if (jpegFrameMarkers.has(marker) && size >= 8) {
      return [header.getUint16(offset + 5), header.getUint16(offset + 3)];
    }
    offset += size;
  }
}

async function prepareImage(file: File) {
  // Leave small originals intact to avoid an unnecessary lossy encode.
  if (file.size <= 2 * 1024 * 1024 || file.size > maxProductImageBytes || !productImageTypes.includes(file.type)) return file;
  try {
    const dimensions = stillImageDimensions(await file.arrayBuffer(), file.type);
    if (!dimensions) return file;
    const [width, height] = dimensions;
    if (!width || !height || Math.max(width, height) > maxCatalogImageEdge || width * height > maxCatalogImagePixels) return file;
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    try {
      const edge = Math.max(bitmap.width, bitmap.height);
      const scale = Math.min(1, 1600 / edge);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) return file;
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.92));
      if (blob?.type === 'image/webp' && blob.size < file.size) {
        return new File([blob], 'catalog-image.webp', { type: blob.type });
      }
    } finally {
      bitmap.close();
    }
  } catch {
    // The server also accepts originals and validates the bytes itself.
  }
  return file;
}

export function prepareCatalogImage(file: File) {
  const result = prepared.get(file) ?? prepareImage(file);
  prepared.set(file, result);
  return result;
}

export async function prepareCatalogUpload(data: FormData, field: 'image' | 'images') {
  const files = data.getAll(field);
  data.delete(field);
  for (const file of files) {
    if (typeof file === 'string') continue;
    data.append(field, await prepareCatalogImage(file));
  }
}
