import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { cartLineKey, cartUnitCount } from '../lib/cart-store.ts';
import { formatPrice } from '../utils/money.ts';
import './register-react-modules.mjs';

const require = createRequire(import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/image') {
      const url = pathToFileURL(require.resolve('next/image.js')).href;
      return { url: 'data:text/javascript,' + encodeURIComponent(`import value from ${JSON.stringify(url)}; export default value.default ?? value;`), shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { CartItem } = await import('../components/cart/cart-item.tsx');
const { CartSummary } = await import('../components/cart/cart-summary.tsx');
const { CartNotices } = await import('../components/cart/cart-notices.tsx');
const { AddToCartButton } = await import('../components/cart/add-to-cart-button.tsx');
const item = { type: 'product', productId: '000000000000000000000001', optionKey: '5g', quantity: 2 };
const details = { name: { en: 'Pepper', ar: 'فلفل' }, image: '/pepper.jpg',
  category: { en: 'Spices', ar: 'توابل' } };
const quote = { ...item, originalUnitPriceFils: 1001, effectiveUnitPriceFils: 500,
  originalLineTotalFils: 2002, lineTotalFils: 1000, discount: { type: 'option', amountFils: 501 }, options: [] };
function render(component, locale) {
  const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'));
  return renderToStaticMarkup(createElement(NextIntlClientProvider, {
    locale, messages, timeZone: 'UTC',
  }, component));
}

for (const locale of ['en', 'ar']) {
  test(`cart items render localized names, images, options and server prices in ${locale}`, () => {
    const html = render(createElement(CartItem, { item, details, quote, full: true }), locale);
    assert.match(html, new RegExp(details.name[locale]));
    assert.match(html, new RegExp(details.category[locale]));
    assert.match(html, /pepper.jpg/);
    assert.match(html, /5g/);
    assert.match(html, /<del/);
    assert.doesNotMatch(html, new RegExp(locale === 'en' ? 'Unit price|Line total|Option discount' : 'سعر الوحدة|إجمالي الصنف|خصم الخيار'));
    assert.ok(html.includes(formatPrice(2002, locale)));
    assert.ok(!html.includes(formatPrice(1001, locale)));
    assert.ok(!html.includes(formatPrice(500, locale)));
    assert.match(html, /<strong[^>]*>/);
    assert.match(html, /type="text"/);
    assert.match(html, /inputMode="numeric"/);
    assert.match(html, /h-8 w-8/);
  });
  test(`unquoted invalid items retain controls and show no cached money in ${locale}`, () => {
    const html = render(createElement(CartItem, { item, details, invalid: true }), locale);
    assert.match(html, new RegExp(details.name[locale]));
    assert.match(html, /data-invalid="true"/);
    assert.doesNotMatch(html, /<del|JOD|د\.أ/);
    assert.match(html, new RegExp(locale === 'en' ? 'Remove' : 'إزالة'));
  });
  test(`summary shows bold payable amount and crossed-out pre-code subtotal without labels in ${locale}`, () => {
    const quotation = { merchandiseSubtotalFils: 4000, finalMerchandiseTotalFils: 3275, discountAmountFils: 725,
      appliedDiscountCode: { code: 'SAVE', type: 'fixed', value: 725 },
      items: [{ type: 'bundle', offerId: 'bundle', quantity: 1 }] };
    const html = render(createElement(CartSummary, { quotation }), locale);
    assert.doesNotMatch(html, /SAVE/);
    assert.ok(html.includes(formatPrice(3275, locale)));
    assert.ok(html.includes(formatPrice(4000, locale)));
    assert.match(html, /<del/);
    assert.doesNotMatch(html, new RegExp(locale === 'en' ? 'Merchandise total|Line total|Net price' : 'إجمالي المنتجات|إجمالي الصنف'));
  });
  test(`Sheet cards show only the line total and offer notes, with controls below on mobile in ${locale}`, () => {
    const html = render(createElement(CartItem, { item, details, quote }), locale);
    assert.ok(html.includes(formatPrice(quote.lineTotalFils, locale)));
    assert.doesNotMatch(html, /<del/);
    assert.doesNotMatch(html, new RegExp(locale === 'en' ? 'Unit price|Option discount per unit' : 'سعر الوحدة|خصم الخيار للوحدة'));
    assert.match(html, /data-slot="cart-item-actions" class="col-span-full/);
    assert.match(html, /sm:col-start-3/);
    assert.match(html, /<details/);
    assert.match(html, /<textarea[^>]*maxLength="1000"/i);
    assert.match(html, new RegExp(locale === 'en' ? 'Do you have additional notes' : 'هل لديك ملاحظات إضافية'));
  });
  test(`bundles list included products, options and quantities even in the Sheet in ${locale}`, () => {
    const bundle = { type: 'bundle', offerId: '000000000000000000000002', quantity: 1 };
    const html = render(createElement(CartItem, {
      item: bundle, details: { name: { en: 'Spice box', ar: 'باقة توابل' },
        contents: [{ name: details.name, optionKey: '10g', quantity: 2 }] },
    }), locale);
    assert.match(html, new RegExp(details.name[locale]));
    assert.match(html, /10g × 2/);
    assert.match(html, new RegExp(locale === 'en' ? 'Bundle offers' : 'عروض الباقات'));
  });
  test(`Sheet summary omits breakdown and customer notices explain checkout in ${locale}`, () => {
    const quotation = { merchandiseSubtotalFils: 4000, finalMerchandiseTotalFils: 3275, discountAmountFils: 725,
      appliedDiscountCode: { code: 'SAVE' } };
    const html = render(createElement(CartSummary, { quotation, full: false }), locale);
    assert.doesNotMatch(html, /SAVE/);
    assert.ok(html.includes(formatPrice(4000, locale)));
    assert.ok(!html.includes(formatPrice(3275, locale)));
    const notices = render(createElement(CartNotices), locale);
    const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).Cart;
    for (const key of ['priceNotice', 'couponNotice', 'deliveryNotice']) assert.ok(notices.includes(messages[key]));
    assert.doesNotMatch(notices, /this phase/);
  });
}

test('SSR add buttons remain disabled until browser hydration', () => {
  assert.match(render(createElement(AddToCartButton, { selection: item }), 'en'), /disabled/);
});

function widget(locale, hydrated = true, loading = false, valid = true, items = [item, { type: 'bundle', offerId: 'b', quantity: 3 }]) {
  const source = readFileSync(new URL('../components/cart/cart-widget.tsx', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS,
  } });
  const events = [];
  const state = { hydrated, open: false, items };
  const mocks = {
    '@/components/ui/button': { Button: 'Button', buttonVariants: () => 'button' },
    'next-intl': { useLocale: () => locale, useTranslations: () => (key, values) => key === 'open' ? `cart ${values.count}` : key },
    './use-cart': { useCart: (selector) => selector(state) },
    './cart-provider': { useCartQuote: () => ({ loading, canCheckout: hydrated && !loading && valid }) },
    '@/lib/cart-store': { cartUnitCount, cartStore: { getState: () => ({ setOpen: (open) => events.push(open) }) } },
  };
  const exports = {};
  runInNewContext(outputText, { exports, require: (name) => mocks[name]
    ?? (name === 'react/jsx-runtime' ? require(name) : new Proxy({}, { get: (_, key) => key })) });
  return { tree: exports.CartWidget(), events };
}
function find(tree, type) {
  if (tree?.type === type) return tree;
  for (const child of [tree?.props?.children].flat(Infinity)) {
    if (child && typeof child === 'object') { const found = find(child, type); if (found) return found; }
  }
}

for (const locale of ['en', 'ar']) {
  test(`Sheet supports mobile viewport, safe areas and ${locale} direction, and routes only to cart`, () => {
    const { tree, events } = widget(locale);
    const content = find(tree, 'SheetContent');
    assert.equal(content.props.side, locale === 'ar' ? 'left' : 'right');
    assert.equal(content.props.dir, locale === 'ar' ? 'rtl' : 'ltr');
    assert.match(content.props.className, /h-dvh! w-full!/);
    assert.match(content.props.className, /overflow-hidden/);
    assert.match(find(tree, 'SheetFooter').props.className, /safe-area-inset-bottom/);
    assert.match(find(tree, 'SheetFooter').props.className, /shrink-0/);
    assert.ok(find(find(tree, 'SheetFooter'), 'CartSheetSubtotal'));
    assert.ok(find(find(tree, 'SheetFooter'), 'CartNotices'));
    assert.equal(find(tree, 'Link').props.href, '/cart');
    find(tree, 'Link').props.onClick();
    tree.props.onOpenChange(true);
    assert.deepEqual(events, [false, true]);
    const trigger = find(tree, 'SheetTrigger');
    assert.equal(trigger.props.render.props['aria-label'], 'cart 5');
    assert.match(trigger.props.render.props.className, /end-4/);
    assert.equal(cartLineKey(item), JSON.stringify(['product', item.productId, item.optionKey]));
  });
}

test('floating badge and Sheet trigger remain hydration-safe', () => {
  const { tree } = widget('en', false);
  const trigger = find(tree, 'SheetTrigger');
  assert.equal(trigger.props.render.props.disabled, true);
  assert.equal(trigger.props.render.props['aria-label'], 'cart 0');
});

for (const locale of ['en', 'ar']) {
  for (const loading of [false, true]) {
    test(`empty Sheet only offers Continue Shopping in ${locale}, loading=${loading}`, () => {
      const { tree, events } = widget(locale, true, loading, true, []);
      const footer = find(tree, 'SheetFooter');
      assert.equal(find(footer, 'CartSheetSubtotal'), undefined);
      assert.equal(find(footer, 'CartNotices'), undefined);
      assert.equal(find(footer, 'Link'), undefined);
      const actions = footer.props.children.filter((child) => child?.type === 'Button');
      assert.equal(actions.length, 1);
      assert.equal(actions[0].props.children, 'continue');
      assert.notEqual(actions[0].props.disabled, true);
      actions[0].props.onClick();
      assert.deepEqual(events, [false]);
    });
  }
}
test('background validation disables only the Sheet Checkout action, not cart access or Continue Shopping', () => {
  const { tree, events } = widget('en', true, true);
  assert.equal(find(tree, 'Link'), undefined);
  const footer = find(tree, 'SheetFooter');
  const buttons = footer.props.children.filter((child) => child?.type === 'Button');
  assert.equal(buttons[0].props.children, 'viewCart');
  assert.equal(buttons[0].props.disabled, true);
  assert.equal(buttons[0].props['aria-busy'], true);
  assert.equal(buttons[1].props.children, 'continue');
  assert.notEqual(buttons[1].props.disabled, true);
  buttons[1].props.onClick();
  assert.deepEqual(events, [false]);
  assert.equal(find(tree, 'SheetTrigger').props.render.props.disabled, false);
});

test('failed validation still permits opening the cart page to correct errors after checking ends', () => {
  const { tree } = widget('en', true, false, false);
  assert.equal(find(tree, 'Link').props.href, '/cart');
});

test('English and Arabic cart messages cover the same labels and validation codes', () => {
  const read = (locale) => JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).Cart;
  assert.deepEqual(Object.keys(read('en')).sort(), Object.keys(read('ar')).sort());
  assert.deepEqual(Object.keys(read('en').errors).sort(), Object.keys(read('ar').errors).sort());
  assert.equal(read('en').viewCart, 'Checkout');
  const source = readFileSync(new URL('../components/cart/cart-content.tsx', import.meta.url), 'utf8');
  assert.match(source, /<Button\s+disabled/);
  assert.match(source, /render={<Link href="\/checkout"/);
  assert.match(source, /disabled={!quotation \|\| loading \|\| Boolean\(failure\)}/);
});
