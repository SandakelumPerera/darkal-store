import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { createCartStore } from '../lib/cart-store.ts';
import { insertCartSelection } from '../lib/cart-insertion.ts';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../components/products/product-card-cart.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: {
  jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS,
} });
const product = {
  _id: '000000000000000000000001', name: { en: 'Pepper', ar: 'فلفل' },
  image: '/pepper.jpg', category: { en: 'Spices', ar: 'توابل' },
  availability: true, options: [['250g', 1800], ['500g', 3000]], optionPricing: {},
};

function setup(overrides = {}, hydrated = true, locale = 'en') {
  const store = createCartStore({ getItem: () => null, setItem() {}, removeItem() {} });
  store.setState({ hydrated });
  const component = { ...product, ...overrides };
  const notifications = [];
  const mocks = {
    react: { useState: () => [false, () => {}] },
    'next-intl': { useTranslations: () => (key, values) => values?.name ? `${values.name} added` : values?.option ?? key },
    '@/components/cart/use-cart': { useCart: (selector) => selector(store.getState()) },
    '@/lib/cart-store': { cartStore: store },
    '@/components/cart/add-to-cart': { addToCart: (selection, details, message) => {
      const added = insertCartSelection(store, selection, details);
      if (added) notifications.push(message);
      return added;
    } },
    '@/utils/money': { formatPrice: (price) => String(price) },
  };
  const exports = {};
  runInNewContext(outputText, { exports, require: (name) => mocks[name]
    ?? (name === 'react/jsx-runtime' ? require(name) : new Proxy({}, { get: (_, key) => key })) });
  return { store, notifications, render: () => exports.ProductCardCart({ product: component, locale }) };
}

function findAll(tree, type) {
  if (!tree || typeof tree !== 'object') return [];
  return [
    ...(tree.type === type ? [tree] : []),
    ...[tree.props?.children].flat(Infinity).flatMap((child) => findAll(child, type)),
  ];
}

test('single-option card opens for a new line and reports every successful addition', () => {
  const { store, notifications, render } = setup({ options: [product.options[0]] });
  const tree = render();
  assert.equal(findAll(tree, 'Popover').length, 0);
  const [button] = findAll(tree, 'Button');
  button.props.onClick();
  assert.equal(store.getState().open, true);
  store.getState().setOpen(false);
  button.props.onClick();
  assert.equal(store.getState().items.length, 1);
  assert.equal(store.getState().items[0].quantity, 2);
  assert.equal(store.getState().items[0].optionKey, '250g');
  assert.equal(store.getState().open, false);
  assert.deepEqual(notifications, ['Pepper added', 'Pepper added']);
  assert.equal(findAll(render(), 'span')[0].props.children, 2);
});

for (const locale of ['en', 'ar']) {
  test(`multi-option card stays above its trigger and adds the selected option in ${locale}`, () => {
    const { store, render } = setup({}, true, locale);
    const tree = render();
    const [popover] = findAll(tree, 'PopoverContent');
    assert.equal(popover.props.side, 'top');
    assert.equal(popover.props.collisionAvoidance.side, 'none');
    assert.equal(popover.props.collisionAvoidance.fallbackAxisSide, 'none');
    assert.equal(popover.props.dir, locale === 'ar' ? 'rtl' : 'ltr');
    const buttons = findAll(popover, 'Button');
    assert.equal(buttons.length, 2);
    assert.equal(buttons[1].props['aria-label'], '500g');
    buttons[1].props.onClick();
    assert.equal(store.getState().open, true);
    store.getState().setOpen(false);
    buttons[1].props.onClick();
    assert.equal(store.getState().items[0].optionKey, '500g');
    assert.equal(store.getState().items[0].quantity, 2);
    assert.equal(store.getState().open, false);
  });
}

test('card cart controls disable unavailable, optionless and unhydrated products', () => {
  for (const [overrides, hydrated] of [[{ availability: false }, true], [{ options: [] }, true], [{}, false]]) {
    const { render } = setup(overrides, hydrated);
    const tree = render();
    assert.equal(findAll(tree, 'PopoverTrigger')[0].props.render.props.disabled, true);
    for (const button of findAll(tree, 'Button')) assert.equal(button.props.disabled, true);
  }
});
