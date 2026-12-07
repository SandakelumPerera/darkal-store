import 'server-only';

import sharp from 'sharp';
import { maxProductImageBytes, productImageTypes } from '@/data/product-images';

const allowedImageFormats = new Set(['jpeg', 'png', 'webp']);

export async function processCatalogImage(image: File, format: 'webp' | 'jpeg') {
  if (!productImageTypes.includes(image.type) || !/\.(?:jpe?g|png|webp)$/i.test(image.name) || image.size < 1 || image.size > maxProductImageBytes) {
    throw new Error('Invalid image type or size.');
  }
  const input = Buffer.from(await image.arrayBuffer());
  try {
    const pipeline = sharp(input, { failOn: 'error', limitInputPixels: 36_000_000 });
    const metadata = await pipeline.metadata();
    if (!metadata.format || !allowedImageFormats.has(metadata.format) || !metadata.width || !metadata.height || metadata.width > 6000 || metadata.height > 6000 || (metadata.pages ?? 1) > 1) {
      throw new Error('Unsupported image content.');
    }
    const oriented = pipeline.rotate().resize(2000, 2000, { fit: 'inside', withoutEnlargement: true });
    if (format === 'webp') return await oriented.webp({ quality: 85 }).toBuffer();
    return await oriented.resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff' }).jpeg({ quality: 85 }).toBuffer();
  } catch {
    throw new Error(`“${image.name}” is not a valid JPEG, PNG, or WebP image.`);
  }
}
