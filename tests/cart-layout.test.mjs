import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { renderToStaticMarkup } from 'react-dom/server';
import { cartLineKey } from '../lib/cart-store.ts';
import { formatPrice } from '../utils/money.ts';
import { cartDiscountError } from '../lib/cart-discount-feedback.ts';

const require = createRequire(import.meta.url);
const item = { type: 'product', productId: '000000000000000000000001', optionKey: 'small', quantity: 1 };
const quotation = { items: [item], merchandiseSubtotalFils: 4000, finalMerchandiseTotalFils: 3275 };
function load(name, exported, { state, quote }) {
  const source = readFileSync(new URL(`../components/cart/${name}.tsx`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS,
  } });
  const t = (key) => key;
  t.has = () => true;
  const mocks = {
    'next-intl': { useTranslations: () => t, useLocale: () => 'en' },
    './use-cart': { useCart: (selector) => selector(state) },
    './cart-provider': { useCartQuote: () => quote },
    '@/lib/cart-store': { cartLineKey },
    '@/lib/cart-discount-feedback': { cartDiscountError },
    '@/utils/money': { formatPrice },
    '@/components/ui/button': { Button: 'Button', buttonVariants: () => '' },
  };
  const exports = {};
  runInNewContext(outputText, {
    exports, require: (name) => mocks[name] ?? (name === 'react/jsx-runtime' ? require(name)
      : new Proxy({}, { get: (_, key) => key })),
  });
  return exports[exported];
}
function find(tree, type) {
  if (tree?.type === type) return tree;
  for (const child of [tree?.props?.children].flat(Infinity)) {
    if (child && typeof child === 'object') { const result = find(child, type); if (result) return result; }
  }
}
const fixture = () => ({
  state: { items: [item], hydrated: true, details: {}, notice: null },
  quote: { quotation, loading: false, failure: null, retry() {} },
});

test('Sheet confines scrolling to the item list and leaves all footer content outside it', () => {
  const CartContent = load('cart-content', 'CartContent', fixture());
  const tree = CartContent({});
  const list = find(tree, 'ul');
  assert.equal(list.props['data-slot'], 'cart-items');
  assert.match(list.props.className, /min-h-0 flex-1.*overflow-y-auto/);
  assert.match(tree.props.className, /flex.*overflow-hidden/);
  assert.equal(find(tree, 'CartSummary'), undefined);
  assert.equal(find(tree, 'CartNotices'), undefined);
  assert.equal(find(tree, 'CartDiscount'), undefined);
});

test('full cart page retains the normal list, discount field and detailed summary', () => {
  const CartContent = load('cart-content', 'CartContent', fixture());
  const tree = CartContent({ full: true });
  assert.doesNotMatch(find(tree, 'ul').props.className, /overflow-y-auto/);
  assert.ok(find(tree, 'CartDiscount'));
  assert.ok(find(tree, 'CartSummary'));
  assert.ok(find(tree, 'CartNotices'));
});

test('coupon errors do not create a page-wide banner while item errors still do', () => {
  const data = fixture();
  data.quote.quotation = null;
  data.quote.failure = { code: 'codeExpired', issues: [{ code: 'codeExpired', path: ['discountCode'] }] };
  let Content = load('cart-content', 'CartContent', data);
  let tree = Content({ full: true });
  assert.equal(find(tree, 'Button').props['aria-describedby'], 'checkout-deferred');
  assert.ok(find(tree, 'CartDiscount'));
  data.quote.failure = { code: 'offerExpired', issues: [{ code: 'offerExpired', path: ['items', 0] }] };
  Content = load('cart-content', 'CartContent', data);
  tree = Content({ full: true });
  assert.equal(find(tree, 'Button').props.children, 'retry');
});

test('pinned subtotal uses merchandise subtotal, not the code-discounted total', () => {
  const Subtotal = load('cart-sheet-subtotal', 'CartSheetSubtotal', fixture());
  const html = renderToStaticMarkup(Subtotal());
  assert.ok(html.includes(formatPrice(4000, 'en')));
  assert.ok(!html.includes(formatPrice(3275, 'en')));
  assert.match(html, /cart-sheet-subtotal/);
  assert.match(html, /subtotal/);
});

test('subtotal row stays present during loading and errors without showing stale money', () => {
  for (const loading of [true, false]) {
    const data = fixture();
    data.quote = { ...data.quote, quotation: null, loading, failure: loading ? null : { code: 'offerExpired' } };
    const Subtotal = load('cart-sheet-subtotal', 'CartSheetSubtotal', data);
    const html = renderToStaticMarkup(Subtotal());
    assert.match(html, /cart-sheet-subtotal/);
    assert.match(html, /—/);
    assert.ok(!html.includes(formatPrice(4000, 'en')));
  }
});

test('empty cart subtotal is zero while hydration still uses an unknown placeholder', () => {
  const data = fixture();
  data.state.items = [];
  data.quote.quotation = null;
  let Subtotal = load('cart-sheet-subtotal', 'CartSheetSubtotal', data);
  assert.ok(renderToStaticMarkup(Subtotal()).includes(formatPrice(0, 'en')));
  data.state.hydrated = false;
  Subtotal = load('cart-sheet-subtotal', 'CartSheetSubtotal', data);
  assert.match(renderToStaticMarkup(Subtotal()), /—/);
});

test('background validation retains the summary, coupon field and subtotal without a loading message', () => {
  const data = fixture();
  data.quote.loading = true;
  data.quote.refreshing = true;
  const Content = load('cart-content', 'CartContent', data);
  const tree = Content({ full: true });
  assert.ok(find(tree, 'CartSummary'));
  assert.ok(find(tree, 'CartDiscount'));
  assert.equal(find(tree, 'p').props.id, 'checkout-deferred');
  const Subtotal = load('cart-sheet-subtotal', 'CartSheetSubtotal', data);
  const html = renderToStaticMarkup(Subtotal());
  assert.ok(html.includes(formatPrice(4000, 'en')));
  assert.doesNotMatch(html, /—/);
});
