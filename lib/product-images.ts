import 'server-only';

import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { maxProductImages, maxProductImageBytes, productImageTypes } from '@/data/product-images';
import { processCatalogImage } from '@/lib/image-processing';

export async function saveProductImages(images: File[], sku: string, existingImages: string[] = []) {
  if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(sku) || sku.length > 100) {
    throw new Error('Invalid product code for image storage.');
  }
  if (images.length + existingImages.length > maxProductImages) throw new Error('You can add up to three images.');
  if (images.length === 0) return [];

  const converted = await Promise.all(images.map(async (image) => {
    if (!productImageTypes.includes(image.type) || image.size > maxProductImageBytes) {
      throw new Error('Invalid product image.');
    }
    return processCatalogImage(image, 'webp');
  }));

  const uploadRoot = path.resolve(process.cwd(), 'public', 'uploads', 'products');
  const productDirectory = path.resolve(uploadRoot, sku);
  if (!productDirectory.startsWith(`${uploadRoot}${path.sep}`)) throw new Error('Unsafe product image path.');

  let filesOnDisk: string[] = [];
  try {
    filesOnDisk = await readdir(productDirectory);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const occupied = new Set<number>();
  for (const value of [...existingImages, ...filesOnDisk]) {
    const match = value.match(/-image-0([1-3])\.webp$/);
    if (match) occupied.add(Number(match[1]));
  }
  const slots = [1, 2, 3].filter((slot) => !occupied.has(slot)).slice(0, converted.length);
  if (slots.length !== converted.length) throw new Error('No safe image slots remain for this product.');

  await mkdir(productDirectory, { recursive: true });
  const saved: string[] = [];
  for (let index = 0; index < converted.length; index += 1) {
    const filename = `${sku}-image-${String(slots[index]).padStart(2, '0')}.webp`;
    const target = path.join(productDirectory, filename);
    await writeFile(target, converted[index], { flag: 'wx' });
    saved.push(`/uploads/products/${sku}/${filename}`);
  }
  return saved;
}
