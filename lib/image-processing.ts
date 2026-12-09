import 'server-only';
import sharp from 'sharp';
import {
  isAnimatedPng,
  maxCatalogImageEdge,
  maxCatalogImagePixels,
  maxProductImageBytes,
} from '@/data/product-images';

const formats = new Set(['jpeg', 'png', 'webp']);
const targetBytes = 300 * 1024;
const maxBytes = 500 * 1024;
const attempts = [
  [1600, 80, targetBytes],
  [1600, 76, targetBytes],
  [1600, 72, maxBytes],
  [1440, 76, maxBytes],
  [1280, 76, maxBytes],
  [1120, 74, maxBytes],
] as const;

export class CatalogImageError extends Error {
  readonly code:
    | 'imageRequired'
    | 'imageLimit'
    | 'imageInvalid'
    | 'imageTooLarge'
    | 'imageCannotCompress'
    | 'imageStorageFailed';

  constructor(code: CatalogImageError['code']) {
    super(code);
    this.code = code;
  }
}

export async function processCatalogImage(image: File) {
  if (image.size > maxProductImageBytes)
    throw new CatalogImageError('imageTooLarge');
  if (!image.size) throw new CatalogImageError('imageInvalid');
  const input = Buffer.from(await image.arrayBuffer());
  try {
    // Check the signature before asking Sharp to parse a potentially complex format.
    if (
      !(input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff) &&
      !input
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      !(
        input.toString('ascii', 0, 4) === 'RIFF' &&
        input.toString('ascii', 8, 12) === 'WEBP'
      )
    ) {
      throw new CatalogImageError('imageInvalid');
    }
    const pipeline = sharp(input, {
      failOn: 'warning',
      limitInputPixels: maxCatalogImagePixels,
    });
    const { format, width, height, pages } = await pipeline.metadata();
    if (
      !format ||
      !formats.has(format) ||
      !width ||
      !height ||
      Math.max(width, height) > maxCatalogImageEdge ||
      (pages ?? 1) !== 1 ||
      (format === 'png' && isAnimatedPng(input))
    ) {
      throw new CatalogImageError('imageInvalid');
    }

    // Decode and normalize once. Retain alpha and discard the source metadata.
    const base = await pipeline
      .autoOrient()
      .resize(1600, 1600, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (const [edge, quality, byteLimit] of attempts) {
      const result = await sharp(base.data, { raw: base.info })
        .resize(edge, edge, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality, alphaQuality: 100 })
        .toBuffer({ resolveWithObject: true });
      if (result.data.length <= byteLimit) {
        return {
          bytes: result.data,
          width: result.info.width,
          height: result.info.height,
        };
      }
    }
  } catch {
    throw new CatalogImageError('imageInvalid');
  }
  throw new CatalogImageError('imageCannotCompress');
}
