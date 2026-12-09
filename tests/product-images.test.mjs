import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { NextRequest } from 'next/server.js';
import { saveCatalogImages } from '../lib/catalog-image-storage.ts';
import { processCatalogImage } from '../lib/image-processing.ts';
import { maxProductImageBytes, productImage } from '../data/product-images.ts';
import { catalogImageSource } from '../data/catalog-image-source.ts';
import { parseProductForm } from '../lib/product-form-parser.ts';
import Product from '../models/Product.ts';
import Category from '../models/Category.ts';
import { saveAdminCategory } from '../lib/admin-category-data.ts';
import { mockCatalogStorage } from './helpers/catalog-image-fixture.mjs';
import { mockAdminDatabase } from './helpers/admin-user-fixture.mjs';
import './register-react-modules.mjs';

async function png(colour, width = 32, height = 32) {
  const bytes = await sharp({
    create: { width, height, channels: 3, background: colour },
  })
    .png()
    .toBuffer();
  return new File([bytes], 'upload.png', { type: 'image/png' });
}

test('large images shrink to WebP while dimensions, orientation and transparency are respected', async () => {
  const width = 2200;
  const height = 1600;
  const bytes = await sharp(randomBytes(width * height * 3), {
    raw: { width, height, channels: 3 },
  })
    .png()
    .toBuffer();
  const result = await processCatalogImage(
    new File([bytes], 'large.png', { type: 'image/png' }),
  );
  assert.ok(bytes.length > 10_000_000 && bytes.length <= maxProductImageBytes);
  assert.ok(
    result.bytes.length <= 500 * 1024 &&
      result.bytes.length < bytes.length / 10,
  );
  assert.ok(
    result.width <= 1600 &&
      Math.abs(result.height - (result.width * height) / width) <= 1,
  );
  assert.equal((await sharp(result.bytes).metadata()).format, 'webp');

  const portrait = await sharp({
    create: { width: 32, height: 64, channels: 4, background: '#12345680' },
  })
    .png()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const rotated = await processCatalogImage(
    new File([portrait], 'portrait.png'),
  );
  assert.deepEqual([rotated.width, rotated.height], [64, 32]);
  const alpha = await sharp(rotated.bytes).ensureAlpha().raw().toBuffer();
  assert.equal(alpha[3], 128);
});

test('unauthorized requests, invalid content, and oversized inputs are rejected', async () => {
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/catalog_fixture';
  const routes = await Promise.all([
    import('../app/api/admin/products/route.ts'),
    import('../app/api/admin/categories/route.ts'),
    import('../app/api/admin/offers/route.ts'),
  ]);
  for (const { POST } of routes) {
    const request = new NextRequest('http://localhost/api/admin', {
      method: 'POST',
      body: 'invalid multipart',
    });
    assert.equal((await POST(request)).status, 401);
    assert.equal(request.bodyUsed, false);
  }

  const valid = await png('red');
  for (const file of [
    new File(['fake'], 'spoof.png', { type: 'image/png' }),
    new File(['<svg/>'], 'svg.png', { type: 'image/png' }),
    new File([valid.slice(0, 40)], 'truncated.png'),
    await png('red', 8193, 1),
    await png('red', 6100, 6100),
    new File([new Uint8Array(maxProductImageBytes + 1)], 'large.png'),
  ])
    await assert.rejects(
      processCatalogImage(file),
      /imageInvalid|imageTooLarge/,
    );
});

test('failed replacements clean up only rejected uploads and repeated files reuse existing storage', async (t) => {
  const { stored, uploads, deletions } = mockCatalogStorage(t);
  const original = await png('red');
  const replacement = await png('blue');
  const current = await saveCatalogImages(
    { files: [original, original] },
    async (images) => images,
  );
  assert.equal(uploads.length, 1);

  await assert.rejects(
    saveCatalogImages({ current, files: [replacement] }, async () => {
      throw new mongoose.Error.ValidationError();
    }),
    mongoose.Error.ValidationError,
  );
  assert.ok(stored.has(current[0].url));
  assert.equal(stored.size, 1);
  assert.equal(deletions.length, 1);

  const saved = await saveCatalogImages(
    { current, files: [replacement] },
    async (images) => images,
  );
  assert.deepEqual(
    await saveCatalogImages(
      { current: saved, files: [replacement] },
      async (images) => images,
    ),
    saved,
  );
  assert.equal(uploads.length, 3);
  assert.ok(stored.has(current[0].url));
  assert.ok(stored.has(saved[0].url));
  await assert.rejects(
    saveCatalogImages(
      { current, files: [], retained: [saved[0].url] },
      async () => {
        assert.fail('Foreign image reached the save callback');
      },
    ),
    /imageInvalid/,
  );

  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/catalog_fixture';
  const { archiveAdminProduct, updateAdminProduct } =
    await import('../lib/admin-product-data.ts');
  mockAdminDatabase(t);
  const name = { en: 'Cumin', ar: 'كمون' };
  const category = {
    _id: '000000000000000000000101',
    slug: 'spices',
    code: 'SPC',
    name,
    enabled: true,
    sortOrder: 0,
  };
  t.mock.method(Category, 'exists', async () => ({ _id: category._id }));
  t.mock.method(Category, 'find', () => ({
    sort: () => ({ lean: async () => [category] }),
  }));
  t.mock.method(Product, 'exists', async () => null);
  t.mock.method(Product.prototype, 'save', async function () {
    await this.validate();
    return this;
  });
  const fields = {
    sku: 'SPC-0001',
    categorySlug: category.slug,
    name,
    description: name,
    available_options: { '50g': 1000 },
  };
  const legacy = Product.hydrate({
    ...fields,
    category: name,
    categoryId: category._id,
    images: current,
  });
  const form = new FormData();
  form.set('product', JSON.stringify(fields));
  const retained = await updateAdminProduct(legacy, parseProductForm(form));
  assert.equal(retained.product.image.url, current[0].url);
  assert.equal(legacy.images, undefined);
  assert.equal(uploads.length, 3);

  const historical = { presentation: { image: retained.product.image.url } };
  form.set('image', replacement);
  const changed = await updateAdminProduct(legacy, parseProductForm(form));
  assert.notEqual(changed.product.image.url, historical.presentation.image);
  assert.ok(stored.has(historical.presentation.image));

  t.mock.method(Product, 'findByIdAndUpdate', async (_id, change) => {
    assert.deepEqual(change, { status: false });
    return { image: changed.product.image };
  });
  await archiveAdminProduct('000000000000000000000001');
  assert.ok(stored.has(changed.product.image.url));
  assert.equal(deletions.length, 1);
});

test('product and category writes require a single image and reject extra files', async (t) => {
  const name = { en: 'Spices', ar: 'توابل' };
  const { createAdminProduct } = await import('../lib/admin-product-data.ts');
  const product = new FormData();
  product.set(
    'product',
    JSON.stringify({
      categorySlug: 'spices',
      name,
      description: name,
      available_options: { '50g': 1000 },
    }),
  );
  await assert.rejects(
    createAdminProduct(parseProductForm(product)),
    /imageRequired/,
  );
  const file = await png('green');
  product.set('image', file);
  assert.equal(parseProductForm(product).image.name, file.name);
  product.set('images', file);
  assert.throws(() => parseProductForm(product), /imageLimit/);

  t.mock.method(Category, 'init', async () => Category);
  t.mock.method(Category, 'exists', async () => null);
  const save = t.mock.method(Category.prototype, 'save', async () =>
    assert.fail('An invalid image reached category persistence'),
  );
  const category = new FormData();
  category.set(
    'category',
    JSON.stringify({ code: 'SPC', name, enabled: true }),
  );
  await assert.rejects(saveAdminCategory(category), /imageRequired/);
  category.set(
    'image',
    new File(['invalid content'], 'broken.png', { type: 'image/png' }),
  );
  await assert.rejects(saveAdminCategory(category), /imageInvalid/);
  category.set('images', file);
  await assert.rejects(saveAdminCategory(category), /oneImage/);
  assert.equal(save.mock.callCount(), 0);
});

test('storefront images accept the configured CDN and keep the old cover readable', () => {
  const host = 'catalogfixture.ufs.sh';
  const previous = { url: `https://${host}/f/original` };
  const image = { url: `https://${host}/f/replacement` };
  assert.equal(productImage({ images: [previous] }), previous);
  assert.equal(productImage({ images: [previous], image }), image);
  assert.equal(catalogImageSource(previous.url, host), previous.url);
  assert.equal(
    catalogImageSource('/api/product-images/spices.webp', host),
    '/api/product-images/spices.webp',
  );
  for (const source of [
    undefined,
    ' ',
    'https://other.ufs.sh/f/image',
    `http://${host}/f/image`,
    `https://${host}/f/image?query=value`,
    `//${host}/f/image`,
    'data:image/svg+xml,<svg/>',
  ]) {
    assert.equal(catalogImageSource(source, host), undefined);
  }
});

test('catalog images render a lazy loading placeholder and a fallback for a rejected URL', async () => {
  const imageModule = pathToFileURL(
    createRequire(import.meta.url).resolve('next/image.js'),
  ).href;
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier !== 'next/image') return nextResolve(specifier, context);
      return {
        url:
          'data:text/javascript,' +
          encodeURIComponent(
            `import image from ${JSON.stringify(imageModule)}; export default image.default ?? image;`,
          ),
        shortCircuit: true,
      };
    },
  });
  try {
    const { CatalogImage } =
      await import('../components/shared/catalog-image.tsx');
    const props = { alt: 'Cumin', sizes: '56px' };
    const loading = renderToStaticMarkup(
      createElement(CatalogImage, { ...props, src: '/cumin.webp' }),
    );
    assert.match(loading, /data-slot="skeleton"/);
    assert.match(loading, /loading="lazy"/);
    assert.match(loading, /sizes="56px"/);
    const fallback = renderToStaticMarkup(
      createElement(CatalogImage, { ...props, src: 'javascript:bad' }),
    );
    assert.match(fallback, /role="img" aria-label="Cumin"/);
    assert.doesNotMatch(fallback, /data-slot="skeleton"|<img/);
  } finally {
    hook.deregister();
  }
});
