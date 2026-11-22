import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { getFormErrorMessages } from '../utils/form-errors.ts';
import './register-react-modules.mjs';

// Exercise form submission without mounting a Next.js navigation tree.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/utils/i18n/routing') {
      return {
        url: 'data:text/javascript,' + encodeURIComponent('export const useRouter = () => ({ replace() {} });'),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { toast } = await import('../components/ui/toast.tsx');
const { useFormErrorNotification } = await import('../components/admin/use-form-error-notification.tsx');
const { useProductForm } = await import('../components/admin/products/use-product-form.ts');
const { useOfferForm } = await import('../components/admin/offers/use-offer-form.ts');
const { useDiscountCodeForm } = await import('../components/admin/discount-codes/use-discount-code-form.ts');
const messages = Object.fromEntries(['en', 'ar'].map((locale) => [
  locale, JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')),
]));

function renderHook(useHook, locale = 'en') {
  let result;
  function Harness() {
    result = useHook();
    return null;
  }
  renderToStaticMarkup(h(NextIntlClientProvider, {
    locale, messages: messages[locale], timeZone: 'Asia/Colombo',
  }, h(Harness)));
  return result;
}

const event = () => ({ preventDefault() {}, persist() {} });
const description = (notification) => typeof notification.description === 'string'
  ? notification.description : renderToStaticMarkup(notification.description);
const product = {
  _id: '000000000000000000000001', sku: 'SPC-0001', name: { en: 'Cumin', ar: 'كمون' },
  description: { en: 'Ground cumin', ar: 'كمون مطحون' }, category: { en: 'Spices', ar: 'بهارات' },
  available_options: { '50g': 1250 }, product_image_urls: ['https://example.com/cumin.webp'],
  availability: true, featured: false,
};

test('form error collection includes nested options, array roots and server errors without traversing refs', () => {
  const images = [{ message: 'imageInvalid' }];
  images.root = { message: 'imageRequired' };
  const errors = {
    title: { en: { message: 'required' }, ar: { message: 'required' } },
    items: [{ quantity: { message: 'quantityInvalid', ref: { message: 'not a validation error' } } }],
    images, type: { type: 'invalid_value', message: 'invalidRequest' },
    root: { server: { message: 'saveFailed' } },
  };
  errors.circular = errors;
  assert.deepEqual(getFormErrorMessages(errors), [
    'required', 'quantityInvalid', 'imageInvalid', 'imageRequired', 'invalidRequest', 'saveFailed',
  ]);
  assert.equal(images.root.message, 'imageRequired');
  assert.deepEqual(getFormErrorMessages(undefined), []);
});

test('invalid product submissions notify once and preserve all inline field errors', async (t) => {
  const add = t.mock.method(toast, 'add', () => 'error');
  const save = t.mock.fn(async () => false);
  const { form, submit } = renderHook(() => useProductForm(undefined, save));
  await submit(event());
  assert.equal(save.mock.callCount(), 0);
  assert.equal(add.mock.callCount(), 1);
  const notification = add.mock.calls[0].arguments[0];
  assert.equal(notification.type, 'error');
  assert.equal(notification.title, messages.en.admin.common.formError);
  assert.ok(description(notification).includes(messages.en.admin.product.imageRequired));
  assert.ok(description(notification).includes(messages.en.admin.common.required));
  assert.equal(form.getFieldState('nameEn').error.message, 'common.required');
  assert.equal(form.getFieldState('images').error.root.message, 'product.imageRequired');
  await submit(event());
  assert.equal(add.mock.calls[1].arguments[0].id, notification.id);
});

test('valid product submissions do not produce a validation notification', async (t) => {
  const add = t.mock.method(toast, 'add', () => 'error');
  const save = t.mock.fn(async () => false);
  const { submit } = renderHook(() => useProductForm(product, save));
  await submit(event());
  assert.equal(save.mock.callCount(), 1);
  assert.equal(add.mock.callCount(), 0);
});

test('a product editor can submit again after a successful save', async (t) => {
  const save = t.mock.fn(async () => true);
  const { submit, submitting } = renderHook(() => useProductForm(product, save));
  assert.equal(submitting, false);
  await submit(event());
  await submit(event());
  assert.equal(save.mock.callCount(), 2);
});

test('product submissions stay pending and reject duplicate clicks only while saving', async (t) => {
  let release;
  let entered;
  const pending = new Promise((resolve) => { release = resolve; });
  const started = new Promise((resolve) => { entered = resolve; });
  const save = t.mock.fn(async () => {
    entered();
    await pending;
    return true;
  });
  const { form, submit } = renderHook(() => useProductForm(product, save));
  const states = [];
  const unsubscribe = form.subscribe({
    formState: { isSubmitting: true },
    callback: ({ isSubmitting }) => states.push(isSubmitting),
  });
  t.after(unsubscribe);
  const first = submit(event());
  await started;
  try {
    await submit(event());
    assert.equal(save.mock.callCount(), 1);
    assert.equal(states.at(-1), true);
  } finally {
    release();
    await first;
  }
  assert.equal(states.at(-1), false);
  await submit(event());
  assert.equal(save.mock.callCount(), 2);
});

test('a failed product save releases its submit lock for a retry', async (t) => {
  const save = t.mock.fn(async () => false);
  const { submit } = renderHook(() => useProductForm(product, save));
  await submit(event());
  await submit(event());
  assert.equal(save.mock.callCount(), 2);
});

test('offers and discount codes notify on invalid submission and retain inline errors', async (t) => {
  const add = t.mock.method(toast, 'add', () => 'error');
  for (const [useHook, field, namespace] of [
    [() => useOfferForm(new Map()), 'title.en', 'offers'],
    [() => useDiscountCodeForm(), 'code', 'discount.codes'],
  ]) {
    const { form, submit } = renderHook(useHook);
    await submit(event());
    assert.ok(form.getFieldState(field).error);
    assert.equal(add.mock.calls.at(-1).arguments[0].id, `admin-${namespace}-form-errors`);
  }
  assert.equal(add.mock.callCount(), 2);
});

test('duplicate discount codes show the same server error inline and in a notification', async (t) => {
  const add = t.mock.method(toast, 'add', () => 'error');
  t.mock.method(globalThis, 'fetch', async () => Response.json({ code: 'duplicateCode', error: 'Duplicate code' }, { status: 409 }));
  const { form, submit } = renderHook(() => useDiscountCodeForm());
  form.setValue('code', 'SAVE10');
  form.setValue('value', '10');
  await submit(event());
  assert.equal(form.getFieldState('code').error.message, 'duplicateCode');
  assert.equal(add.mock.callCount(), 1);
  assert.equal(description(add.mock.calls[0].arguments[0]), messages.en.admin.discount.codes.duplicateCode);
});

test('offer save failures retain the server error and show a matching notification', async (t) => {
  const add = t.mock.method(toast, 'add', () => 'error');
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Unavailable' }, { status: 500 }));
  const productId = product._id;
  const offer = {
    _id: '000000000000000000000002', title: product.name, description: product.description,
    items: [{ productId, optionKey: '50g', quantity: 2 }], discountFils: 500, expiresAt: null, isActive: true,
  };
  const { form, submit } = renderHook(() => useOfferForm(new Map([[productId, {
    availability: true, status: true, available_options: product.available_options,
  }]]), offer));
  await submit(event());
  assert.equal(form.getFieldState('root.server').error.message, 'saveFailed');
  assert.equal(add.mock.callCount(), 1);
  assert.equal(description(add.mock.calls[0].arguments[0]), messages.en.admin.offers.saveFailed);
});

test('offer editors release their lock after successful saves', async (t) => {
  t.mock.method(toast, 'add', () => 'success');
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ offer: {} }));
  const productId = product._id;
  const offer = {
    _id: '000000000000000000000002', title: product.name, description: product.description,
    items: [{ productId, optionKey: '50g', quantity: 2 }], discountFils: 500, expiresAt: null, isActive: true,
  };
  const { submit } = renderHook(() => useOfferForm(new Map([[productId, {
    availability: true, status: true, available_options: product.available_options,
  }]]), offer));
  await submit(event());
  await submit(event());
  assert.equal(fetch.mock.callCount(), 2);
});

test('discount-code editors release their lock after successful saves', async (t) => {
  t.mock.method(toast, 'add', () => 'success');
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ discountCode: {} }));
  const { form, submit } = renderHook(() => useDiscountCodeForm());
  form.setValue('code', 'SAVE10');
  form.setValue('value', '10');
  await submit(event());
  await submit(event());
  assert.equal(fetch.mock.callCount(), 2);
});

test('notifications translate nested product errors into Arabic and safely handle unknown errors', (t) => {
  const add = t.mock.method(toast, 'add', () => 'error');
  const notify = renderHook(() => useFormErrorNotification('product'), 'ar');
  notify({ images: { root: { message: 'product.imageRequired' } } });
  assert.equal(description(add.mock.calls[0].arguments[0]), messages.ar.admin.product.imageRequired);
  notify({ unknown: { message: 'unrecognizedError' } });
  assert.equal(description(add.mock.calls[1].arguments[0]), messages.ar.admin.common.invalidField);
});
