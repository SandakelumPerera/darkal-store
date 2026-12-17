import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { GET } from '../app/api/contact-information/route.ts';
import { getContactDetails } from '../data/contact.ts';

const require = createRequire(import.meta.url);

function load(filename, locale) {
  const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).Contact;
  const source = readFileSync(new URL(`../components/${filename}.tsx`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require: name => {
      if (name === 'next-intl/server') return { getTranslations: async () => key => {
        assert.equal(typeof messages[key], 'string');
        return messages[key];
      } };
      if (name === 'react/jsx-runtime') return require(name);
      return new Proxy({}, { get: (_, key) => key });
    },
  });
  return exports;
}

function elements(tree) {
  if (!tree || typeof tree !== 'object') return [];
  return [tree, ...[tree.props?.children].flat(Infinity).flatMap(elements)];
}

test('public contact information omits unknown details and uses server configuration', async (t) => {
  const variables = ['STORE_CONTACT_EMAIL', 'STORE_PHONE', 'STORE_WHATSAPP', 'STORE_ADDRESS_EN', 'STORE_ADDRESS_AR', 'STORE_HOURS_EN', 'STORE_HOURS_AR', 'STORE_MAP_EMBED_URL', 'STORE_MAP_DIRECTIONS_URL'];
  for (const key of variables) {
    const previous = process.env[key];
    delete process.env[key];
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  const response = await GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const details = await response.json();
  assert.equal(details.email, '');
  assert.deepEqual(details.emails, []);
  assert.equal(details.phone, '');
  assert.deepEqual(details.phones, []);
  assert.equal(details.address.en, '');
  assert.equal(details.mapEmbedUrl, '');
  process.env.STORE_CONTACT_EMAIL = 'info@darkalstore.com, darkalstore@gmail.com';
  process.env.STORE_PHONE = '+962 79 888 98 11, +962 78 90 20 334, +962 77 93 93 93 7';
  process.env.STORE_MAP_EMBED_URL = 'https://www.google.com/maps/embed?pb=sample';
  process.env.STORE_MAP_DIRECTIONS_URL = 'https://www.google.com/maps/dir/?api=1&destination=store';
  const configured = await getContactDetails();
  assert.equal(configured.email, 'info@darkalstore.com');
  assert.deepEqual(configured.emails, ['info@darkalstore.com', 'darkalstore@gmail.com']);
  assert.equal(configured.phone, '+962 79 888 98 11');
  assert.deepEqual(configured.phones, ['+962 79 888 98 11', '+962 78 90 20 334', '+962 77 93 93 93 7']);
  assert.equal(configured.mapEmbedUrl, process.env.STORE_MAP_EMBED_URL);
  assert.equal(configured.directionsUrl, process.env.STORE_MAP_DIRECTIONS_URL);
});

for (const locale of ['en', 'ar']) {
  test(`store details render localized address and working contact links (${locale})`, async () => {
    process.env.STORE_PHONE = '+962 79 888 98 11, 0096278 90 20 334, +962 77 93 93 93 7';
    process.env.STORE_WHATSAPP = '+962 79 123 4567';
    process.env.STORE_CONTACT_EMAIL = 'info@darkalstore.com, darkalstore@gmail.com';
    process.env.STORE_ADDRESS_EN = 'Configured address';
    process.env.STORE_ADDRESS_AR = 'عنوان محدد';
    process.env.STORE_HOURS_EN = 'Configured hours';
    process.env.STORE_HOURS_AR = 'ساعات محددة';
    const details = await getContactDetails();
    const { ContactInformation } = load('contact-information', locale);
    const nodes = elements(await ContactInformation({ locale, details }));
    const links = nodes.filter(node => node.type === 'a');
    assert.deepEqual(links.map(node => node.props.href), [
      'tel:+962798889811',
      'tel:+962789020334',
      'tel:+962779393937',
      'https://wa.me/962791234567',
      'mailto:info@darkalstore.com',
      'mailto:darkalstore@gmail.com',
    ]);
    assert.ok(links.every(node => node.props.dir === 'ltr'));
    assert.ok(nodes.some(node => node.type === 'address'));
    assert.ok(nodes.some(node => node.props?.children === details.address[locale]));
    assert.ok(nodes.some(node => node.props?.children === details.hours[locale]));
  });

  test(`map uses the backend URL and opens matching directions safely (${locale})`, async () => {
    process.env.STORE_MAP_EMBED_URL = 'https://www.google.com/maps/embed?pb=sample';
    process.env.STORE_MAP_DIRECTIONS_URL = 'https://www.google.com/maps/dir/?api=1&destination=store';
    const details = await getContactDetails();
    const { ContactMap } = load('contact-map', locale);
    const nodes = elements(await ContactMap({ locale, details, storeName: 'Darkal Store' }));
    const frame = nodes.find(node => node.type === 'iframe');
    assert.equal(frame.props.src, details.mapEmbedUrl);
    assert.equal(frame.props.loading, 'lazy');
    assert.ok(frame.props.title);
    const link = nodes.find(node => node.type === 'Button').props.render;
    assert.equal(link.props.href, details.directionsUrl);
    assert.equal(link.props.target, '_blank');
    assert.equal(link.props.rel, 'noopener noreferrer');
  });
}
