import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { createTranslator, hasLocale } from 'next-intl';

const require = createRequire(import.meta.url);
const en = require('../messages/en.json');
const ar = require('../messages/ar.json');

function load(path, resolve) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  const exports = {};
  runInNewContext(outputText, { exports, require: resolve });
  return exports;
}

function metadataForRoot(readLocale) {
  return load('lib/page-metadata.ts', (name) => {
    switch (name) {
      case 'server-only': return {};
      case 'next/root-params': return { locale: readLocale };
      case 'next-intl': return { createTranslator, hasLocale };
      case '@/config/site': return { getSiteConfig: () => ({ name: 'Test Store' }) };
      case '@/messages/en.json': return en;
      case '@/messages/ar.json': return ar;
      case '@/utils/i18n/routing': return { routing: { locales: ['en', 'ar'], defaultLocale: 'en' } };
      default: throw new Error(`Unexpected metadata dependency: ${name}`);
    }
  }).getPageMetadata;
}

test('metadata stays localized across root locales and preserves private robots directives', async () => {
  let locale = 'en';
  const metadata = metadataForRoot(async () => locale);
  for (const language of ['en', 'ar', 'en']) {
    locale = language;
    const messages = language === 'ar' ? ar : en;
    assert.equal((await metadata('about')).title, `${messages.About.title} | Test Store`);
    assert.equal((await metadata('offers')).description, messages.Promotions.intro);
    assert.equal((await metadata('store')).description, messages.Metadata.storeDescription.replace('{storeName}', 'Test Store'));
    for (const page of ['checkout', 'order', 'admin']) {
      const result = await metadata(page);
      assert.equal(result.robots.index, false);
      assert.equal(result.robots.follow, false);
    }
    assert.equal((await metadata('order')).title, `${messages.Metadata.orderTitle} | Test Store`);
  }
});

test('every metadata export works while ordinary URL params are unavailable to the prefetched shell', async () => {
  const metadata = metadataForRoot(async () => 'ar');
  const paths = ['layout.tsx', 'about/page.tsx', 'contact/page.tsx', 'terms/page.tsx', 'privacy/page.tsx',
    'offers/page.tsx', 'checkout/page.tsx', 'orders/[reference]/page.tsx', 'admin/layout.tsx'];
  const unavailableUrlProps = new Proxy({}, { get() { throw new Error('URL data is unavailable during shell prefetch'); } });
  for (const path of paths) {
    const { generateMetadata } = load(`app/[locale]/${path}`, (name) => {
      if (name === '@/lib/page-metadata') return { getPageMetadata: metadata };
      return {};
    });
    const result = await generateMetadata(unavailableUrlProps);
    assert.ok(result.title, path);
  }
});
