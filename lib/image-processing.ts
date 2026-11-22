import 'server-only';

import sharp from 'sharp';

const allowedImageFormats = new Set(['jpeg', 'png', 'webp']);

export async function processCatalogImage(image: File, format: 'webp' | 'jpeg') {
  const input = Buffer.from(await image.arrayBuffer());
  try {
    const pipeline = sharp(input, { failOn: 'error', limitInputPixels: 40_000_000 });
    const metadata = await pipeline.metadata();
    if (!metadata.format || !allowedImageFormats.has(metadata.format) || !metadata.width || !metadata.height) {
      throw new Error('Unsupported image content.');
    }
    const oriented = pipeline.rotate();
    if (format === 'webp') return await oriented.webp({ quality: 85 }).toBuffer();
    return await oriented.resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff' }).jpeg({ quality: 85 }).toBuffer();
  } catch {
    throw new Error(`“${image.name}” is not a valid JPEG, PNG, or WebP image.`);
  }
}
