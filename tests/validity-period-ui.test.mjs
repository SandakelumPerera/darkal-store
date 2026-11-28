import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { FormProvider, useForm } from 'react-hook-form';
import './register-react-modules.mjs';

const require = createRequire(import.meta.url);
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === '@/utils/i18n/routing') return {
    url: 'data:text/javascript,' + encodeURIComponent(`import React from ${JSON.stringify(pathToFileURL(require.resolve('react')).href)}; export const Link = ({children,...props}) => { delete props.replace; return React.createElement("a",props,children); };`), shortCircuit: true,
  };
  if (specifier === 'next/image') return {
    url: 'data:text/javascript,' + encodeURIComponent(`import image from ${JSON.stringify(pathToFileURL(require.resolve('next/image.js')).href)}; export default image.default ?? image;`), shortCircuit: true,
  };
  return nextResolve(specifier, context);
} });

const { ProductOptions } = await import('../components/admin/products/product-options.tsx');
const { OfferForm } = await import('../components/admin/offers/offer-form.tsx');
const { DiscountCodeForm } = await import('../components/admin/discount-codes/discount-code-form.tsx');
const { createEmptyProductForm, createPriceOption } = await import('../components/admin/products/product-form-data.ts');
const { offerDefaults } = await import('../components/admin/offers/offer-form-schema.ts');
const { discountCodeDefaults } = await import('../components/admin/discount-codes/discount-code-form-schema.ts');

function Harness({ type }) {
  const defaultValues = type === 'product' ? { ...createEmptyProductForm(), options: [
    { ...createPriceOption('250g', '1'), enabled: true, percentage: '10' },
  ] } : type === 'offer' ? offerDefaults() : discountCodeDefaults();
  const form = useForm({ defaultValues });
  const content = type === 'product' ? createElement(ProductOptions)
    : type === 'offer' ? createElement(OfferForm, { products: [], pricingProducts: new Map(), submitting: false, onSubmit() {} })
      : createElement(DiscountCodeForm, { form, submitting: false, onSubmit() {} });
  return createElement(FormProvider, { ...form }, content);
}

for (const locale of ['en', 'ar']) {
  for (const type of ['product', 'offer', 'code']) {
    test(`${type} form groups two distinct single pickers as a validity period in ${locale}`, () => {
      const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'));
      const html = renderToStaticMarkup(createElement(NextIntlClientProvider, { locale, messages, timeZone: 'UTC' }, createElement(Harness, { type })));
      assert.equal((html.match(/data-slot="date-time-picker"/g) ?? []).length, 2);
      assert.match(html, new RegExp(`<legend[^>]*>${messages.ValidityPeriod.title}</legend>`));
      assert.ok(html.includes(messages.ValidityPeriod.availableFrom));
      assert.ok(html.includes(messages.ValidityPeriod.expiresAt));
      assert.ok(html.includes('name="' + (type === 'product' ? 'options.0.startsAt' : 'startsAt') + '"'));
      assert.ok(html.includes('name="' + (type === 'product' ? 'options.0.expiry' : 'expiresAt') + '"'));
      assert.doesNotMatch(html, /rangeHelp|Select two dates|اختر تاريخين/);
    });
  }
}
