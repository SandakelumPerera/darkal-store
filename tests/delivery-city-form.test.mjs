import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import './register-react-modules.mjs';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/utils/i18n/routing') {
      return {
        url: 'data:text/javascript,' + encodeURIComponent(
          'export const router = { replace() {} }; export const useRouter = () => router;',
        ),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { router } = await import('@/utils/i18n/routing');
const { toast } = await import('../components/ui/toast.tsx');
const { useCityForm } = await import('../components/admin/delivery/use-city-form.ts');
const { cityDefaults } = await import('../components/admin/delivery/delivery-form-schema.ts');
const messages = JSON.parse(readFileSync(new URL('../messages/en.json', import.meta.url), 'utf8'));
const values = {
  identifier: 'irbid', name: { en: 'Irbid', ar: 'إربد' }, feeFils: '2.5', isActive: false,
};
const event = () => ({ preventDefault() {}, persist() {} });

function renderForm(t, entry) {
  let result;
  function Harness() {
    result = useCityForm(entry);
    return null;
  }
  renderToStaticMarkup(createElement(NextIntlClientProvider, {
    locale: 'en', messages, timeZone: 'Asia/Amman',
  }, createElement(Harness)));
  t.after(result.form.subscribe({ formState: { values: true }, callback() {} }));
  t.mock.method(toast, 'add', () => 'notification');
  return result;
}

test('successful city creation clears every field before navigating, including for a cached new-city form', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ city: {} }));
  const { form, submit } = renderForm(t);
  for (const [field, value] of Object.entries(values)) form.setValue(field, value);
  assert.deepEqual(form.getValues(), values);
  const navigate = t.mock.method(router, 'replace', (path) => {
    assert.equal(path, '/admin/delivery');
    assert.deepEqual(form.getValues(), cityDefaults());
  });
  await submit(event());
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(navigate.mock.callCount(), 1);
  assert.deepEqual(form.getValues(), cityDefaults());
  // A preserved form instance must not resubmit the city that was just created.
  await submit(event());
  assert.equal(fetch.mock.callCount(), 1);
  assert.ok(form.getFieldState('identifier').error);
});

test('failed city creation preserves entered details so it can be corrected and retried', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ code: 'duplicateIdentifier' }, { status: 409 }));
  const navigate = t.mock.method(router, 'replace', () => {});
  const { form, submit } = renderForm(t);
  for (const [field, value] of Object.entries(values)) form.setValue(field, value);
  await submit(event());
  assert.deepEqual(form.getValues(), values);
  assert.equal(form.getFieldState('identifier').error.message, 'duplicateIdentifier');
  assert.equal(navigate.mock.callCount(), 0);
});

test('successful editing retains existing city details rather than resetting to new-city defaults', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ city: {} }));
  t.mock.method(router, 'replace', () => {});
  const entry = { ...values, feeFils: 2500, _id: '000000000000000000000001' };
  const { form, submit } = renderForm(t, entry);
  await submit(event());
  assert.deepEqual(form.getValues(), cityDefaults(entry));
});
