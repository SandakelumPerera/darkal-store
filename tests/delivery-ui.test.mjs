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
    return nextResolve(['next/navigation', 'next/link'].includes(specifier) ? `${specifier}.js` : specifier, context);
  },
});

const { CityTable } = await import('../components/admin/delivery/city-table.tsx');
const entry = { _id: 'one', identifier: 'amman', name: { en: 'Amman', ar: 'عمّان' }, feeFils: 2501, isActive: true };

function render(locale, props) {
  const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'));
  return renderToStaticMarkup(createElement(NextIntlClientProvider, {
    locale, messages, timeZone: 'Asia/Amman',
  }, createElement(CityTable, { retry() {}, busy: false, onDelete() {}, ...props })));
}

for (const locale of ['en', 'ar']) {
  test(`delivery table renders localized city data, actions and loading states (${locale})`, () => {
    const html = render(locale, { data: [entry] });
    assert.match(html, /Amman/);
    assert.match(html, /عمّان/);
    assert.match(html, /dir="rtl"/);
    assert.match(html, new RegExp(`/${locale}/admin/delivery/one/edit`));
    assert.match(html, new RegExp(`/${locale}/admin/delivery/settings`));
    assert.match(html, /2[.,]501|٢٫٥٠١/);
    assert.doesNotMatch(html, /data-slot="skeleton"/);
    assert.match(render(locale, {}), /aria-busy="true"/);
    assert.match(render(locale, {}), /data-slot="skeleton"/);
    assert.match(render(locale, { data: [] }), /role="status"/);
    assert.match(render(locale, { error: 'Test failure' }), /Test failure/);
  });
}

test('English and Arabic delivery messages have matching complete keys', () => {
  const en = JSON.parse(readFileSync(new URL('../messages/en.json', import.meta.url))).admin.delivery;
  const ar = JSON.parse(readFileSync(new URL('../messages/ar.json', import.meta.url))).admin.delivery;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ar).sort());
  assert.ok(Object.values(ar).every((value) => /[\u0600-\u06ff]/.test(value)));
});
