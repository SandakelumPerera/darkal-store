import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { cartDiscountError } from '../lib/cart-discount-feedback.ts';
import { formatPrice } from '../utils/money.ts';

const require = createRequire(import.meta.url);
function find(tree, type) {
  if (tree?.type === type) return tree;
  for (const child of [tree?.props?.children].flat(Infinity)) {
    if (child && typeof child === 'object') { const result = find(child, type); if (result) return result; }
  }
}
function harness({ locale = 'en', code, failure = null, quotation = null } = {}) {
  const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).Cart;
  const t = (key, values = {}) => (key.split('.').reduce((value, part) => value?.[part], messages) ?? key)
    .replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
  t.has = (key) => key.split('.').reduce((value, part) => value?.[part], messages) !== undefined;
  const state = { discountCode: code, items: [{ type: 'bundle', offerId: '000000000000000000000001', quantity: 1 }] };
  const quote = { failure, quotation };
  const notifications = [];
  const values = [], refs = [], effects = [];
  let stateIndex, refIndex, effectIndex, pending;
  const source = readFileSync(new URL('../components/cart/cart-discount.tsx', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS,
  } });
  const mocks = {
    react: {
      useState(initial) {
        const index = stateIndex++;
        if (!(index in values)) values[index] = initial;
        return [values[index], (value) => { values[index] = value; }];
      },
      useRef(initial) { const index = refIndex++; return refs[index] ??= { current: initial }; },
      useEffect(effect, deps) {
        const index = effectIndex++;
        if (!effects[index] || deps.some((value, i) => !Object.is(value, effects[index][i]))) pending.push(effect);
        effects[index] = deps;
      },
    },
    'next-intl': { useTranslations: () => t, useLocale: () => locale },
    '@/utils/money': { formatPrice },
    './use-cart': { useCart: (selector) => selector(state) },
    './cart-provider': { useCartQuote: () => quote },
    '@/lib/cart-discount-feedback': { cartDiscountError },
    '@/data/discount-code': { discountCodeMaxLength: 100 },
    '@/components/ui/toast': { toast: { add: (value) => notifications.push(value) } },
    '@/lib/cart-store': { cartStore: { getState: () => ({
      ...state,
      applyCode(value) {
        if (!value.trim() || value.trim().length > 100) return false;
        state.discountCode = value.trim().toUpperCase();
        return true;
      },
      removeCode() { state.discountCode = undefined; },
    }) } },
  };
  const exports = {};
  runInNewContext(outputText, { exports, require: (name) => mocks[name]
    ?? (name === 'react/jsx-runtime' ? require(name) : new Proxy({}, { get: (_, key) => key })) });
  function render({ beforeEffects } = {}) {
    stateIndex = refIndex = effectIndex = 0;
    pending = [];
    const tree = exports.CartDiscount();
    beforeEffects?.(state);
    pending.forEach((effect) => effect());
    return tree;
  }
  return { render, state, quote, notifications, messages };
}

test('coupon control switches from Apply to Remove without exposing a second code or Replace button', () => {
  const app = harness();
  let tree = app.render();
  assert.equal(find(tree, 'Button').props.children, app.messages.applyCode);
  find(tree, 'Input').props.onChange({ target: { value: ' save ' } });
  tree = app.render();
  tree.props.onSubmit({ preventDefault() {} });
  app.quote.quotation = { appliedDiscountCode: { code: 'SAVE' } };
  tree = app.render();
  assert.equal(find(tree, 'Input').props.value, 'SAVE');
  assert.equal(find(tree, 'Input').props.readOnly, true);
  assert.equal(find(tree, 'Button').props.children, app.messages.removeCode);
  assert.equal(find(tree, 'Button').props.type, 'button');
  find(tree, 'Button').props.onClick();
  app.quote.quotation = null;
  tree = app.render();
  assert.equal(app.state.discountCode, undefined);
  assert.equal(find(tree, 'Input').props.value, '');
  assert.equal(find(tree, 'Button').props.children, app.messages.applyCode);
});

for (const locale of ['en', 'ar']) {
  test(`coupon input shows a localized example placeholder in ${locale}`, () => {
    const app = harness({ locale });
    const input = find(app.render(), 'Input');
    assert.equal(input.props.placeholder, app.messages.discountCodePlaceholder);
    assert.ok(input.props.placeholder.includes('CODE20'));
    assert.equal(input.props.value, '', 'the example must not become a submitted code');
  });
  for (const type of ['fixed', 'percentage']) {
    test(`pending ${type} code displays an informational badge without a toast in ${locale}`, () => {
      const pendingDiscountCode = {
        code: 'CODE20', type, value: type === 'fixed' ? 200000 : 20,
        remainingSubtotalFils: 300000, minimumSubtotalFils: 500000,
      };
      const app = harness({ locale, code: 'CODE20', quotation: { pendingDiscountCode, appliedDiscountCode: null } });
      let tree = app.render();
      const badge = find(tree, 'p');
      assert.equal(badge.props.role, 'status');
      const reward = type === 'fixed' ? formatPrice(200000, locale)
        : new Intl.NumberFormat(locale, { style: 'percent' }).format(0.2);
      assert.equal(badge.props.children, app.messages.discountMinimumSpend
        .replace('{remaining}', formatPrice(300000, locale))
        .replace('{discount}', reward).replace('{code}', 'CODE20'));
      assert.equal(find(tree, 'Input').props['aria-invalid'], false);
      assert.equal(find(tree, 'Button').props.children, app.messages.removeCode);
      assert.equal(app.notifications.length, 0);
      app.quote.quotation = { pendingDiscountCode: null, appliedDiscountCode: { code: 'CODE20' } };
      tree = app.render();
      assert.equal(find(tree, 'p'), undefined);
      app.quote.quotation = { pendingDiscountCode, appliedDiscountCode: null };
      tree = app.render();
      assert.equal(find(tree, 'p').props.role, 'status');
      assert.equal(app.notifications.length, 0);
      find(tree, 'Button').props.onClick();
      tree = app.render();
      assert.equal(find(tree, 'p'), undefined, 'removed codes cannot keep an old badge');
    });
  }
  test(`server coupon errors use a localized toast and helper, and rejected codes can be removed in ${locale}`, () => {
    const app = harness({ locale, code: 'SAVE', failure: {
      code: 'codeExpired', issues: [{ code: 'codeExpired', path: ['discountCode'] }],
    } });
    let tree = app.render();
    const helper = find(tree, 'p');
    assert.equal(helper.props.id, 'cart-code-error');
    assert.equal(helper.props.children, app.messages.errors.codeExpired);
    assert.equal(find(tree, 'Input').props['aria-describedby'], 'cart-code-error');
    assert.equal(find(tree, 'Input').props['aria-invalid'], true);
    assert.equal(find(tree, 'Input').props.readOnly, true);
    assert.equal(find(tree, 'Button').props.children, app.messages.removeCode);
    assert.equal(app.notifications.length, 1);
    assert.equal(app.notifications[0].description, app.messages.errors.codeExpired);
    app.render();
    app.quote.failure = null; app.render();
    app.quote.failure = { code: 'codeExpired', issues: [{ code: 'codeExpired', path: ['discountCode'] }] };
    app.render();
    assert.equal(app.notifications.length, 1, 'background revalidation must not repeat the toast');
    tree = app.render();
    find(tree, 'Button').props.onClick();
    app.quote.failure = null;
    tree = app.render();
    assert.equal(app.state.discountCode, undefined);
    assert.equal(find(tree, 'Input').props.readOnly, false);
    assert.equal(find(tree, 'Button').props.children, app.messages.applyCode);
    find(tree, 'Input').props.onChange({ target: { value: 'OTHER' } });
    tree = app.render();
    assert.equal(find(tree, 'p'), undefined, 'old code errors must not label a new draft');
    tree.props.onSubmit({ preventDefault() {} });
    assert.equal(app.state.discountCode, 'OTHER');
  });
}

test('client validation notifies by toast and helper without persisting an invalid code', () => {
  const app = harness();
  find(app.render(), 'Input').props.onChange({ target: { value: 'x'.repeat(101) } });
  app.render().props.onSubmit({ preventDefault() {} });
  const tree = app.render();
  assert.equal(app.state.discountCode, undefined);
  assert.equal(find(tree, 'p').props.children, app.messages.errors.codeInvalid);
  assert.equal(app.notifications[0].description, app.messages.errors.codeInvalid);
});

for (const locale of ['en', 'ar']) {
  test(`empty or whitespace-only coupon submission is optional and never an error in ${locale}`, () => {
    const app = harness({ locale });
    for (const value of ['', '   ']) {
      find(app.render(), 'Input').props.onChange({ target: { value } });
      app.render().props.onSubmit({ preventDefault() {} });
      const tree = app.render();
      assert.equal(app.state.discountCode, undefined);
      assert.equal(find(tree, 'Input').props.value, '');
      assert.equal(find(tree, 'Input').props['aria-invalid'], false);
      assert.equal(find(tree, 'Input').props['aria-describedby'], undefined);
      assert.equal(find(tree, 'p'), undefined);
      assert.equal(app.notifications.length, 0);
    }
  });

  test(`removing a rejected coupon ignores stale errors and blank submissions in ${locale}`, () => {
    const app = harness({ locale, code: 'BAD', failure: {
      code: 'codeNotFound', issues: [{ code: 'codeNotFound', path: ['discountCode'] }],
    } });
    let tree = app.render();
    assert.equal(app.notifications.length, 1);
    find(tree, 'Button').props.onClick();
    tree = app.render();
    tree.props.onSubmit({ preventDefault() {} });
    tree = app.render();
    assert.equal(app.state.discountCode, undefined);
    assert.equal(find(tree, 'Input').props.value, '');
    assert.equal(find(tree, 'Input').props['aria-invalid'], false);
    assert.equal(find(tree, 'p'), undefined);
    assert.equal(app.notifications.length, 1, 'removal and blank resubmission must not toast');
  });
}

test('clearing a non-empty invalid draft clears the helper and permits shopping without a code', () => {
  const app = harness();
  find(app.render(), 'Input').props.onChange({ target: { value: 'x'.repeat(101) } });
  app.render().props.onSubmit({ preventDefault() {} });
  assert.equal(find(app.render(), 'Input').props['aria-invalid'], true);
  find(app.render(), 'Input').props.onChange({ target: { value: '' } });
  let tree = app.render();
  assert.equal(find(tree, 'p'), undefined);
  tree.props.onSubmit({ preventDefault() {} });
  tree = app.render();
  assert.equal(find(tree, 'Input').props['aria-invalid'], false);
  assert.equal(app.state.discountCode, undefined);
  assert.equal(app.notifications.length, 1, 'clearing must not add another toast');
});

test('a coupon error queued before the cart was emptied cannot toast after clearing or navigation', () => {
  const app = harness({ code: 'SAVE', failure: {
    code: 'codeExpired', issues: [{ code: 'codeExpired', path: ['discountCode'] }],
  } });
  app.render({ beforeEffects(state) { state.items = []; state.discountCode = undefined; } });
  assert.equal(app.notifications.length, 0);
});

test('coupon classification distinguishes minimum-spend/payable errors from stale-item and network errors', () => {
  assert.equal(cartDiscountError({ code: 'minimumSpend', issues: [] }), 'minimumSpend');
  assert.equal(cartDiscountError({ code: 'totalInvalid', issues: [{ code: 'totalInvalid', path: ['discountCode'] }] }), 'totalInvalid');
  assert.equal(cartDiscountError({ code: 'invalidRequest', issues: [{ code: 'invalidRequest', path: ['discountCode'] }] }), 'codeInvalid');
  for (const code of ['totalInvalid', 'productMissing', 'offerExpired', 'networkError']) {
    assert.equal(cartDiscountError({ code, issues: [] }), null);
  }
});
