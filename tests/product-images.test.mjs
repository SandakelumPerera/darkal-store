import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import Product from '../models/Product.ts';
import { updateAdminProduct } from '../lib/admin-product-data.ts';
import { parseProductForm } from '../lib/product-form-parser.ts';
import { saveProductImages } from '../lib/product-images.ts';
import { processCatalogImage } from '../lib/image-processing.ts';

const sku = 'SPC-0001';
const nextSku = 'SPC-0002';
const name = { en: 'Cumin', ar: 'كمون' };
const filename = (code, index) => `${code}-image-${String(index).padStart(2, '0')}.webp`;
const imageUrl = (code, index) => `/uploads/products/${code}/${filename(code, index)}`;
const png = async (color) => new File([await sharp({
  create: { width: 8, height: 8, channels: 3, background: color },
}).png().toBuffer()], 'product.png', { type: 'image/png' });

test('WebP uploads honor the catalog size limit and image orientation', async () => {
  const input = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: 'red' } })
    .withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const output = await processCatalogImage(new File([input], 'large.jpg', { type: 'image/jpeg' }), 'webp');
  const metadata = await sharp(output).metadata();
  assert.equal(metadata.format, 'webp');
  assert.ok(Math.max(metadata.width, metadata.height) <= 2000);
  assert.equal(metadata.orientation, undefined);
});

async function fixture(t, code = sku) {
  const temporaryRoot = path.resolve(tmpdir());
  const root = await mkdtemp(path.join(temporaryRoot, 'chat-spices-images-'));
  t.mock.method(process, 'cwd', () => root);
  t.after(async () => {
    if (path.dirname(root) !== temporaryRoot || !path.basename(root).startsWith('chat-spices-images-')) {
      throw new Error('Unsafe test cleanup path.');
    }
    await rm(root, { recursive: true, force: true });
  });
  t.mock.method(Product, 'exists', async () => false);
  t.mock.method(Product.prototype, 'save', async function () {
    await this.validate();
    return this;
  });
  const uploadRoot = path.join(root, 'public', 'uploads', 'products');
  const folder = (value) => path.join(uploadRoot, value);
  const urls = [1, 2, 3].map((index) => imageUrl(code, index));
  const bytes = await Promise.all(['red', 'green', 'blue'].map(async (color) => (
    sharp(Buffer.from(await (await png(color)).arrayBuffer())).webp().toBuffer()
  )));
  await mkdir(folder(code), { recursive: true });
  await Promise.all(bytes.map((data, index) => writeFile(path.join(folder(code), filename(code, index + 1)), data)));
  const record = Product.hydrate({
    _id: '000000000000000000000001', sku: code, name, description: name,
    category: { en: 'Spices', ar: 'بهارات' }, available_options: { small: 1250 },
    product_image_urls: urls,
  });
  return { root, uploadRoot, folder, urls, bytes, record };
}

function submission(existingImages, images = [], changes = {}) {
  const data = new FormData();
  data.set('product', JSON.stringify({
    categorySlug: 'spices', name, description: name, sku, available_options: { small: 1250 },
    existingImages, ...changes,
  }));
  images.forEach((image) => data.append('images', image));
  return parseProductForm(data);
}

test('replacing all three product images clears occupied slots and obsolete files', async (t) => {
  const { record, urls, bytes, folder, uploadRoot } = await fixture(t);
  await writeFile(path.join(folder(sku), 'obsolete.webp'), 'stale');
  const result = await updateAdminProduct(record, submission([], await Promise.all(['white', 'yellow', 'black'].map(png))));
  assert.deepEqual(result.imageUrls, urls);
  assert.deepEqual((await readdir(folder(sku))).sort(), [1, 2, 3].map((index) => filename(sku, index)));
  for (let index = 0; index < 3; index++) {
    const saved = await readFile(path.join(folder(sku), filename(sku, index + 1)));
    assert.notDeepEqual(saved, bytes[index]);
    assert.equal((await sharp(saved).metadata()).format, 'webp');
  }
  assert.deepEqual(await readdir(uploadRoot), [sku]);
});

test('partial replacement preserves retained image bytes and removes deselected images', async (t) => {
  const { record, urls, bytes, folder } = await fixture(t);
  const result = await updateAdminProduct(record, submission([urls[1]], [await png('white')]));
  assert.deepEqual(result.imageUrls, [imageUrl(sku, 1), imageUrl(sku, 2)]);
  assert.deepEqual(await readFile(path.join(folder(sku), filename(sku, 1))), bytes[1]);
  assert.deepEqual((await readdir(folder(sku))).sort(), [filename(sku, 1), filename(sku, 2)]);
});

test('removing images without uploading new ones rebuilds the final selected set', async (t) => {
  const { record, urls, bytes, folder } = await fixture(t);
  const result = await updateAdminProduct(record, submission([urls[2]]));
  assert.deepEqual(result.imageUrls, [imageUrl(sku, 1)]);
  assert.deepEqual(await readFile(path.join(folder(sku), filename(sku, 1))), bytes[2]);
  assert.deepEqual(await readdir(folder(sku)), [filename(sku, 1)]);
});

test('changing product code migrates retained images and removes the old folder after persistence', async (t) => {
  const { record, urls, bytes, folder, uploadRoot } = await fixture(t);
  t.mock.method(Product.prototype, 'save', async function () {
    assert.equal((await stat(folder(sku))).isDirectory(), true);
    await this.validate();
    return this;
  });
  const result = await updateAdminProduct(record, submission(urls, [], { sku: nextSku, skuChangeConfirmed: true }));
  assert.equal(result.product.sku, nextSku);
  assert.deepEqual(result.imageUrls, [1, 2, 3].map((index) => imageUrl(nextSku, index)));
  assert.deepEqual(await readdir(uploadRoot), [nextSku]);
  for (let index = 0; index < 3; index++) {
    assert.deepEqual(await readFile(path.join(folder(nextSku), filename(nextSku, index + 1))), bytes[index]);
  }
});

test('changing product code and replacing all images removes previous instances', async (t) => {
  const { record, folder, uploadRoot } = await fixture(t);
  const result = await updateAdminProduct(record, submission([], [await png('white')], {
    sku: nextSku, skuChangeConfirmed: true,
  }));
  assert.deepEqual(result.imageUrls, [imageUrl(nextSku, 1)]);
  assert.deepEqual(await readdir(uploadRoot), [nextSku]);
  assert.deepEqual(await readdir(folder(nextSku)), [filename(nextSku, 1)]);
});

test('existing images left under an earlier code are migrated and cleaned up', async (t) => {
  const { record, urls, folder, uploadRoot } = await fixture(t);
  record.sku = nextSku;
  const result = await updateAdminProduct(record, submission(urls, [], { sku: nextSku }));
  assert.deepEqual(result.imageUrls, [1, 2, 3].map((index) => imageUrl(nextSku, index)));
  assert.deepEqual(await readdir(uploadRoot), [nextSku]);
  assert.equal((await readdir(folder(nextSku))).length, 3);
});

test('failed database saves restore the previous images in the same code folder', async (t) => {
  const { record, bytes, folder, uploadRoot } = await fixture(t);
  t.mock.method(Product.prototype, 'save', async () => { throw new Error('Database unavailable'); });
  await assert.rejects(updateAdminProduct(record, submission([], [await png('white')])), /Database unavailable/);
  assert.deepEqual(await readdir(uploadRoot), [sku]);
  for (let index = 0; index < 3; index++) {
    assert.deepEqual(await readFile(path.join(folder(sku), filename(sku, index + 1))), bytes[index]);
  }
});

test('failed code changes keep the old folder and restore any pre-existing destination folder', async (t) => {
  const { record, urls, folder, uploadRoot } = await fixture(t);
  await mkdir(folder(nextSku));
  await writeFile(path.join(folder(nextSku), 'original.webp'), 'original destination');
  t.mock.method(Product.prototype, 'save', async () => { throw new Error('Database unavailable'); });
  await assert.rejects(updateAdminProduct(record, submission(urls, [], {
    sku: nextSku, skuChangeConfirmed: true,
  })), /Database unavailable/);
  assert.deepEqual((await readdir(uploadRoot)).sort(), [sku, nextSku]);
  assert.equal((await readdir(folder(sku))).length, 3);
  assert.equal(await readFile(path.join(folder(nextSku), 'original.webp'), 'utf8'), 'original destination');
});

test('invalid new image content leaves the original folder untouched', async (t) => {
  const { record, bytes, folder, uploadRoot } = await fixture(t);
  const invalid = new File(['not an image'], 'invalid.png', { type: 'image/png' });
  await assert.rejects(updateAdminProduct(record, submission([], [invalid])), /not a valid/);
  assert.deepEqual(await readdir(uploadRoot), [sku]);
  assert.deepEqual(await readFile(path.join(folder(sku), filename(sku, 1))), bytes[0]);
});

test('metadata-only edits do not rewrite unchanged images', async (t) => {
  const { record, urls, folder } = await fixture(t);
  const before = await stat(path.join(folder(sku), filename(sku, 1)));
  const result = await updateAdminProduct(record, submission(urls));
  assert.deepEqual(result.imageUrls, urls);
  assert.equal((await stat(path.join(folder(sku), filename(sku, 1)))).mtimeMs, before.mtimeMs);
});

test('shared legacy and external images remain references during a product code change', async (t) => {
  const { record, urls, uploadRoot } = await fixture(t);
  const shared = ['/api/product-images/legacy.webp', 'https://example.com/product.webp'];
  record.product_image_urls = [urls[0], ...shared];
  const result = await updateAdminProduct(record, submission([urls[0], ...shared], [], {
    sku: nextSku, skuChangeConfirmed: true,
  }));
  assert.deepEqual(result.imageUrls, [imageUrl(nextSku, 1), ...shared]);
  assert.deepEqual(await readdir(uploadRoot), [nextSku]);
});

test('failed creation removes newly published files instead of leaving occupied slots', async (t) => {
  const { uploadRoot } = await fixture(t);
  await assert.rejects(saveProductImages({
    images: [await png('white')], sku: nextSku, existingImages: [],
  }, async () => { throw new Error('Database unavailable'); }), /Database unavailable/);
  assert.deepEqual(await readdir(uploadRoot), [sku]);
  const urls = await saveProductImages({
    images: [await png('white')], sku: nextSku, existingImages: [],
  }, async (imageUrls) => imageUrls);
  assert.deepEqual(urls, [imageUrl(nextSku, 1)]);
});

test('overlapping image replacements wait for the preceding save to finish', async (t) => {
  const { urls, folder, uploadRoot } = await fixture(t);
  const white = await png('white');
  const black = await png('black');
  let release;
  let entered;
  const gate = new Promise((resolve) => { release = resolve; });
  const started = new Promise((resolve) => { entered = resolve; });
  const options = { sku, previousSku: sku, previousImages: urls, existingImages: [] };
  const first = saveProductImages({ ...options, images: [white] }, async () => {
    entered();
    await gate;
  });
  await started;
  let secondSaved = false;
  const second = saveProductImages({ ...options, images: [black] }, async () => { secondSaved = true; });
  await Promise.resolve();
  assert.equal(secondSaved, false);
  release();
  await Promise.all([first, second]);
  assert.equal(secondSaved, true);
  assert.deepEqual(await readdir(uploadRoot), [sku]);
  const stats = await sharp(await readFile(path.join(folder(sku), filename(sku, 1)))).stats();
  assert.equal(stats.channels[0].mean, 0);
});

test('retained images from another product and unsafe product codes are rejected', async (t) => {
  const { record, urls, uploadRoot } = await fixture(t);
  await assert.rejects(updateAdminProduct(record, submission([imageUrl(nextSku, 1)])), /belong to this product/);
  await assert.rejects(saveProductImages({
    sku: '../outside', images: [], existingImages: urls,
  }, async () => {}), /Invalid product code/);
  assert.deepEqual(await readdir(uploadRoot), [sku]);
});
