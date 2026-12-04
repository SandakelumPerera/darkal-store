import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { legalLastUpdated, privacyRights, privacySections, termsSections } from '../data/legal-content.ts';

const messages = Object.fromEntries(['en', 'ar'].map(locale => [locale,
  JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')),
]));

test('legal pages and submission notices have complete matching translations', () => {
  assert.match(legalLastUpdated, /^\d{4}-\d{2}-\d{2}$/);
  const legalKeys = [
    'lastUpdated', 'termsTitle', 'termsDescription', 'termsPrivacyLink', 'termsContactTitle',
    'termsContactBody', 'privacyTitle', 'privacyDescription', 'privacyContactTitle',
    'privacyContactBody', 'contactButton',
    ...[...termsSections, ...privacySections].flatMap(section => [`${section}Title`, `${section}Body`]),
    ...privacyRights,
  ];
  for (const locale of ['en', 'ar']) {
    for (const key of legalKeys) assert.ok(messages[locale].Legal[key]?.trim(), `${locale} Legal.${key}`);
    for (const key of ['legalBefore', 'legalTerms', 'legalAnd', 'legalPrivacy']) {
      assert.ok(messages[locale].Checkout[key]?.trim(), `${locale} Checkout.${key}`);
    }
    for (const key of ['privacyNoticeBefore', 'privacyNoticeLink']) {
      assert.ok(messages[locale].Contact[key]?.trim(), `${locale} Contact.${key}`);
    }
    for (const key of legalKeys) {
      const parameters = value => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
      assert.deepEqual(parameters(messages[locale].Legal[key]), parameters(messages.en.Legal[key]), `${locale} Legal.${key} parameters`);
    }
  }
});
