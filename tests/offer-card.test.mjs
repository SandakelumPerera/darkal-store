import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import './register-react-modules.mjs';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/components/cart/buy-now-button') {
      return { url: 'data:text/javascript,export function BuyNowButton(){return null}', shortCircuit: true };
    }
    if (['next/image', 'next/link'].includes(specifier)) {
      const url = pathToFileURL(createRequire(import.meta.url).resolve(`${specifier}.js`)).href;
      return {
        url: 'data:text/javascript,' + encodeURIComponent(`import component from ${JSON.stringify(url)}; export default component.default ?? component;`),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { default: OfferCard } = await import('../components/Home/offer-card.tsx');
const { default: OfferCountdown } = await import('../components/Home/offer-countdown.tsx');
const { BundleOfferCard } = await import('../components/promotions/bundle-offer-card.tsx');
const messages = JSON.parse(readFileSync(new URL('../messages/en.json', import.meta.url), 'utf8'));
const offer = {
  _id: '000000000000000000000001', type: 'bundle',
  title: { en: 'Spice box', ar: 'باقة توابل' },
  description: { en: 'Fresh spices', ar: 'توابل طازجة' },
  productImage: '/uploads/offers/OFF-0001-img.jpg',
  discountPercentage: 7.28476821192053,
  originalPriceMinor: 7550, reducedPriceMinor: 7000,
  expiresAt: null, items: [],
};

function render(component) {
  return renderToStaticMarkup(createElement(NextIntlClientProvider, {
    locale: 'en', messages, timeZone: 'UTC',
  }, component));
}

test('undated database offer retains card content, exact fixed-discount prices and limited label', () => {
  const html = render(createElement(OfferCard, { offer, locale: 'en' }));
  assert.match(html, /Spice box/);
  assert.match(html, /Fresh spices/);
  assert.match(html, /OFF-0001-img.jpg/);
  assert.match(html, /Limited time offer/);
  assert.match(html, /7\.55/);
  assert.match(html, /7\.00/);
  assert.match(html, /href="\/en\/offers\/000000000000000000000001"/);
  assert.match(html, /href="\/en\/offers\/000000000000000000000001"[^>]*><\/a>/);
  assert.doesNotMatch(html, /role="timer"/);
});

test('offer detail card has no link wrapping its controls', () => {
  const html = render(createElement(OfferCard, { offer, locale: 'en', details: true }));
  assert.doesNotMatch(html, /href="\/en\/offers\/000000000000000000000001"/);
  assert.match(html, /Spice box/);
});

test('dated offers show a countdown alongside the limited offer badge', () => {
  const html = render(createElement(OfferCard, {
    offer: { ...offer, expiresAt: '2099-01-01T00:00:00Z' }, locale: 'en',
  }));
  assert.match(html, /Offer ends in\.\.\./);
  assert.match(html, /role="timer"/);
  assert.match(html, /DAYS/);
  assert.match(html, /HRS/);
  assert.match(html, /MIN/);
  assert.match(html, /SEC/);
  assert.match(html, /Limited time offer/);
});

test('standalone countdown accepts a target date with stable initial values', () => {
  const html = render(createElement(OfferCountdown, { targetDate: new Date('2099-01-01T00:00:00Z') }));
  assert.match(html, /dir="ltr"/);
  assert.match(html, /aria-live="off"/);
  assert.doesNotMatch(html, /NaN/);
});

test('expandable bundle lists each included option with its product image and quantity', () => {
  const product = { _id: 'product-a', name: { en: 'Product A', ar: 'منتج أ' }, image: '/product-a.webp' };
  const html = render(createElement(BundleOfferCard, { offer: {
    ...offer, items: [{ product, optionKey: '100g', quantity: 2 }],
  }, locale: 'en', featured: true }));
  assert.match(html, /What&#x27;s included \(2 items\)/);
  assert.match(html, /data-slot="collapsible-trigger"/);
});

test('individual offer shows its included product cards without a toggle', () => {
  const product = { _id: 'product-a', name: { en: 'Product A', ar: 'منتج أ' }, image: '/product-a.webp' };
  const html = render(createElement(BundleOfferCard, {
    offer: { ...offer, items: [{ product, optionKey: '100g', quantity: 2 }] }, locale: 'en', details: true,
  }));
  assert.match(html, /2 × Product A/);
  assert.match(html, /100g/);
  assert.match(html, /product-a.webp/);
  assert.doesNotMatch(html, /data-slot="collapsible-trigger"/);
});
