import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { productInputSchema } from '../lib/product-input-validation.ts';
import { parseProductForm } from '../lib/product-form-parser.ts';
import Product from '../models/Product.ts';
import { offerDescription } from '../lib/bundle-offer-validation.ts';
import { orderNotesSchema, guestOrderRequestSchema } from '../lib/order-validation.ts';
import { cartQuotationSchema, maxCartQuantity, maxCartLines } from '../lib/cart-validation.ts';
import { createCartStore, cartLineKey } from '../lib/cart-store.ts';
import { processCatalogImage } from '../lib/image-processing.ts';
import { maxProductImageBytes } from '../data/product-images.ts';

const id = '123456789012345678901234';
const product = {
  name: { en: 'Spice', ar: 'بهار' }, description: { en: 'Fresh', ar: 'طازج' },
  categorySlug: 'spices', available_options: { '5g': 1000 },
  additional_notes: { en: '', ar: '' }, existingImages: ['https://example.com/spice.png'],
};

test('oversized product, offer and order text fails at the server and database boundaries', () => {
  assert.equal(productInputSchema.safeParse(product).success, true);
  for (const [field, max] of [['name', 150], ['description', 2000], ['additional_notes', 1000]]) {
    for (const locale of ['en', 'ar']) {
      const oversized = { ...product, [field]: { ...product[field], [locale]: 'x'.repeat(max + 1) } };
      assert.equal(productInputSchema.safeParse(oversized).success, false);
      const form = new FormData(); form.set('product', JSON.stringify(oversized));
      assert.throws(() => parseProductForm(form));
      const document = new Product({ ...oversized, sku: 'SP-0001', category: { en: 'Spices', ar: 'بهارات' } });
      assert.ok(document.validateSync()?.errors[`${field}.${locale}`]);
    }
  }
  assert.equal(offerDescription.safeParse('x'.repeat(4001)).success, false);
  assert.equal(orderNotesSchema.safeParse('x'.repeat(2001)).success, false);
  assert.equal(productInputSchema.safeParse({ ...product, available_options: Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`${i + 1}g`, 1])) }).success, false);
  for (const price of [-1, NaN, Infinity, 1.5]) {
    assert.equal(productInputSchema.safeParse({ ...product, available_options: { '5g': price } }).success, false);
  }
});

test('image processing rejects spoofed, oversized and excessive-dimension images and resizes valid uploads', async () => {
  const png = await sharp({ create: { width: 2100, height: 1, channels: 3, background: 'red' } }).png().toBuffer();
  for (const file of [
    new File(['not an image'], 'spoof.png', { type: 'image/png' }),
    new File([png], 'image.svg', { type: 'image/png' }),
    new File([png], 'image.png', { type: 'application/octet-stream' }),
    new File([new Uint8Array(maxProductImageBytes + 1)], 'large.png', { type: 'image/png' }),
    new File([await sharp({ create: { width: 6001, height: 1, channels: 3, background: 'red' } }).png().toBuffer()], 'wide.png', { type: 'image/png' }),
  ]) await assert.rejects(processCatalogImage(file, 'webp'));
  const output = await processCatalogImage(new File([png], 'valid.png', { type: 'image/png' }), 'webp');
  const metadata = await sharp(output).metadata();
  assert.equal(metadata.format, 'webp'); assert.ok(metadata.width <= 2000);
});

test('cart and order requests enforce existing line and quantity bounds, including in client state', () => {
  const line = { type: 'product', productId: id, optionKey: '5g', quantity: 1 };
  const order = { customer: { firstName: 'Ahmad', lastName: 'Ali', email: 'ahmad@example.com', mobile: '0791234567' }, fulfillment: { method: 'PICKUP' }, acknowledgment: 'signed-quote' };
  for (const quantity of [1, maxCartQuantity, 0, -1, maxCartQuantity + 1, 1.5, NaN, Infinity]) {
    const items = [{ ...line, quantity }]; const valid = quantity === 1 || quantity === maxCartQuantity;
    assert.equal(cartQuotationSchema.safeParse({ items }).success, valid);
    assert.equal(guestOrderRequestSchema.safeParse({ ...order, items }).success, valid);
  }
  assert.equal(cartQuotationSchema.safeParse({ items: Array.from({ length: maxCartLines + 1 }, () => line) }).success, false);
  const store = createCartStore({ getItem: () => null, setItem: () => {}, removeItem: () => {} }); store.setState({ hydrated: true });
  assert.equal(store.getState().addProduct(id, '5g', maxCartQuantity), true);
  assert.equal(store.getState().addProduct(id, '5g', 1), false);
  assert.equal(store.getState().setQuantity(cartLineKey(line), -1), false);
  assert.equal(store.getState().setQuantity(cartLineKey(line), maxCartQuantity + 1), false);
});
