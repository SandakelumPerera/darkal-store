import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { UTApi, UTFile } from 'uploadthing/server';
import { uploadThingImageHost } from '@/config/uploadthing';
import type { CatalogImage } from '@/data/product-images';
import { CatalogImageError, processCatalogImage } from '@/lib/image-processing';

let storage: UTApi | undefined;

export async function saveCatalogImage<T>(file: File | undefined, current: CatalogImage | undefined, save: (image: CatalogImage) => Promise<T>) {
  if (!file) {
    if (!current) throw new CatalogImageError('imageRequired');
    return save(current);
  }
  return saveCatalogImages({ files: [file], current: current ? [current] : [] }, ([image]) => save(image));
}

export async function saveCatalogImages<T>(
  { files, current = [], retained = [] }: {
    files: File[];
    current?: readonly CatalogImage[];
    retained?: string[];
  },
  save: (images: CatalogImage[]) => Promise<T>,
) {
  const images: CatalogImage[] = [];
  for (const url of retained) {
    const image = current.find((candidate) => candidate.url === url);
    if (!image || images.includes(image)) throw new CatalogImageError('imageInvalid');
    images.push(image);
  }
  const pendingIds: string[] = [];
  let saving = false;
  try {
    for (const file of files) {
      const { bytes, width, height } = await processCatalogImage(file);
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      if (images.some((image) => image.sha256 === sha256)) continue;
      const existing = current.find((image) => image.sha256 === sha256);
      if (existing) {
        images.push(existing);
        continue;
      }
      const host = uploadThingImageHost();
      if (!host) throw new CatalogImageError('imageStorageFailed');
      const customId = randomUUID();
      const filename = `${customId}.webp`;
      const api = storage ??= new UTApi();
      pendingIds.push(customId);
      try {
        const { data } = await api.uploadFiles(new UTFile([new Uint8Array(bytes)], filename, {
          type: 'image/webp', customId,
        }), { signal: AbortSignal.timeout(30_000) });
        if (!data || data.ufsUrl !== `https://${host}/f/${data.key}`) {
          throw new CatalogImageError('imageStorageFailed');
        }
        images.push({ url: data.ufsUrl, key: data.key, width, height, sha256 });
      } catch {
        throw new CatalogImageError('imageStorageFailed');
      }
    }
    saving = true;
    return await save(images);
  } catch (error) {
    // A network error during a write can mean MongoDB committed it before the connection dropped.
    const rejected = error instanceof mongoose.Error.ValidationError
      || error instanceof mongoose.Error.VersionError
      || error instanceof mongoose.Error.DocumentNotFoundError
      || (error as { code?: number })?.code === 11000;
    if ((!saving || rejected) && pendingIds.length) {
      try {
        const result = await storage!.deleteFiles(pendingIds, { keyType: 'customId' });
        if (!result.success) console.error('Could not clean up staged catalog images.', pendingIds);
      } catch {
        console.error('Could not clean up staged catalog images.', pendingIds);
      }
    } else if (pendingIds.length) {
      console.warn('Catalog image save outcome could not be confirmed.', pendingIds);
    }
    throw error;
  }
}
