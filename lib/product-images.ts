import 'server-only';

import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isStoredProductImagePath, maxProductImages, maxProductImageBytes, productImageTypes } from '@/data/product-images';
import { processCatalogImage } from '@/lib/image-processing';

type ImageUpdate = {
  allowEmpty?: boolean;
  images: File[];
  sku: string;
  existingImages: string[];
  previousSku?: string;
  previousImages?: string[];
};

type PreparedImage = { bytes: Buffer } | { url: string };

// Serialize overlapping folder updates, including changes between two product codes.
const imageLocks = new Map<string, Promise<void>>();

async function withImageLocks<T>(keys: string[], save: () => Promise<T>): Promise<T> {
  const [key, ...rest] = keys;
  if (!key) return save();
  const previous = imageLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  const tail = previous.then(() => pending);
  imageLocks.set(key, tail);
  await previous;
  try {
    return await withImageLocks(rest, save);
  } finally {
    release();
    if (imageLocks.get(key) === tail) imageLocks.delete(key);
  }
}

function validateSku(sku: string) {
  if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(sku) || sku.length > 100) {
    throw new Error('Invalid product code for image storage.');
  }
}

// Publish the staged image set around persistence, retaining a rollback copy
// until the database confirms the new product code and image URLs.
export async function saveProductImages<T>(
  { images, sku, existingImages, previousSku, previousImages = [], allowEmpty = false }: ImageUpdate,
  save: (imageUrls: string[]) => Promise<T>,
): Promise<T> {
  validateSku(sku);
  if (previousSku) validateSku(previousSku);
  if (!allowEmpty && images.length + existingImages.length === 0) throw new Error('Add at least one product image.');
  if (images.length + existingImages.length > maxProductImages) throw new Error('You can add up to three images.');
  if (previousSku && existingImages.some((url) => !previousImages.includes(url))) {
    throw new Error('Retained images must belong to this product.');
  }
  for (const url of existingImages) {
    if (url.startsWith('/uploads/products/') && (!previousSku || !isStoredProductImagePath(url))) {
      throw new Error('Invalid retained product image path.');
    }
  }
  const previousFolders = [...new Set([
    ...(previousSku ? [previousSku] : []),
    ...previousImages.filter((url) => url.startsWith('/uploads/products/') && isStoredProductImagePath(url))
      .map((url) => url.split('/')[3]),
  ])];
  previousFolders.forEach(validateSku);
  const uploadRoot = path.resolve(process.cwd(), 'public', 'uploads', 'products');
  function directory(name: string) {
    const resolved = path.resolve(uploadRoot, name);
    if (path.dirname(resolved) !== uploadRoot) throw new Error('Unsafe product image path.');
    return resolved;
  }
  async function removeDirectory(target: string) {
    // Check the final absolute path before any recursive removal.
    if (path.dirname(path.resolve(target)) !== uploadRoot) throw new Error('Unsafe product image path.');
    await rm(target, { recursive: true, force: true });
  }
  async function cleanup(target: string) {
    // A cleanup failure must not report a committed database save as a failed save.
    await removeDirectory(target).catch((error: unknown) => console.error('Could not clean up product image folder.', error));
  }

  const keys = [...new Set([sku, ...previousFolders])].sort();
  return withImageLocks(keys.map((key) => directory(key)), async () => {
    if (images.length === 0 && (!previousSku || (
      sku === previousSku && previousFolders.every((folder) => folder === sku) &&
      existingImages.length === previousImages.length &&
      existingImages.every((url, index) => url === previousImages[index])
    ))) {
      return save(existingImages);
    }

    // Read retained local images before replacing either folder. Legacy API and
    // external URLs remain references; they may be shared with other products.
    const retained = await Promise.all(existingImages.map(async (url): Promise<PreparedImage> => {
      if (!url.startsWith('/uploads/products/')) return { url };
      return { bytes: await readFile(path.join(directory(url.split('/')[3]), path.basename(url))) };
    }));
    const converted = await Promise.all(images.map(async (image) => {
      if (!productImageTypes.includes(image.type) || image.size === 0 || image.size > maxProductImageBytes) {
        throw new Error('Invalid product image.');
      }
      return { bytes: await processCatalogImage(image, 'webp') };
    }));

    await mkdir(uploadRoot, { recursive: true });
    const staging = await mkdtemp(directory('.staging-'));
    const target = directory(sku);
    const backup = directory(`.backup-${randomUUID()}`);
    let backedUp = false;
    let published = false;
    try {
      const imageUrls: string[] = [];
      for (const [index, image] of [...retained, ...converted].entries()) {
        if ('bytes' in image) {
          const filename = `${sku}-image-${String(index + 1).padStart(2, '0')}.webp`;
          await writeFile(path.join(staging, filename), image.bytes, { flag: 'wx' });
          imageUrls.push(`/uploads/products/${sku}/${filename}`);
        } else {
          imageUrls.push(image.url);
        }
      }
      try {
        await rename(target, backup);
        backedUp = true;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
      await rename(staging, target);
      published = true;
      const result = await save(imageUrls);

      if (backedUp) await cleanup(backup);
      for (const folder of previousFolders) {
        if (folder !== sku) await cleanup(directory(folder));
      }
      return result;
    } catch (error) {
      // Roll back published files when validation or database persistence fails.
      if (published) await removeDirectory(target);
      if (backedUp) await rename(backup, target);
      throw error;
    } finally {
      await cleanup(staging);
    }
  });
}
