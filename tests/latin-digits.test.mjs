import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createFormatter, NextIntlClientProvider } from 'next-intl';
import { normalizeDigits, parseLocalizedNumber } from '../utils/digits.ts';
import { normalizeInputDigits } from '../utils/input-digits.ts';
import { formatPrice, formatPriceRange, parseJodFils } from '../utils/money.ts';
import { parseOptionPriceInput } from '../utils/option-pricing.ts';
import { parseLocalDateInput } from '../utils/local-date-input.ts';
import { formats } from '../utils/i18n/formats.ts';
import { jordanMobileSchema } from '../lib/order-validation.ts';
import { orderAddressSchema } from '../lib/order-validation.ts';
import { serializeOptions } from '../components/admin/products/product-form-data.ts';
import { discountCodeFormSchema, discountCodeDefaults } from '../components/admin/discount-codes/discount-code-form-schema.ts';
import './register-react-modules.mjs';

const { Input } = await import('../components/ui/input.tsx');
const { Calendar } = await import('../components/ui/calendar.tsx');
const nonLatin = /[\u0660-\u0669\u06f0-\u06f9]/;

test('digit normalization preserves Arabic text, punctuation and existing Latin digits', () => {
  assert.equal(normalizeDigits('شارع ١٢، شقة ۳۴ / 56'), 'شارع 12، شقة 34 / 56');
  assert.equal(normalizeDigits('٠١٢٣٤٥٦٧٨٩ ۰۱۲۳۴۵۶۷۸۹'), '0123456789 0123456789');
  assert.equal(normalizeDigits(''), '');
  assert.equal(parseLocalizedNumber('١٢.٥'), 12.5);
  assert.equal(parseLocalizedNumber(2), 2);
  assert.ok(Number.isNaN(parseLocalizedNumber('١x')));
});

test('money, option prices, phone numbers and date input validation accept Arabic keyboard digits', () => {
  assert.equal(parseJodFils('١٢.٣٤٥'), 12345);
  assert.equal(parseJodFils('۱۲.۳۴۵'), 12345);
  assert.equal(parseJodFils('١.٢٣٤٥'), undefined);
  assert.equal(parseOptionPriceInput('١٢.٥'), 12500);
  assert.equal(jordanMobileSchema.parse('٠٧٩١٢٣٤٥٦٧'), '+962791234567');
  assert.ok(parseLocalDateInput('٢٠٢٦-١١-٢٨T١٢:٣٠') instanceof Date);
});

test('form submission normalizes prices, percentages, option labels and address numbers', () => {
  const { availableOptions, optionDiscounts } = serializeOptions([
    { quantity: '٢٥٠g', price: '١٢.٣٤٥', percentage: '١٥', enabled: true, indefinite: true, expiry: '' },
  ], (key) => key);
  assert.equal(availableOptions['250g'], 12345);
  assert.equal(optionDiscounts['250g'].percentage, 15);
  const clock = () => new Date('2026-11-28T12:00:00Z');
  const fields = { ...discountCodeDefaults(), code: 'SAVE', value: '١٥', minimumSubtotal: '٢.٥', expiresAt: '2026-11-29T12:00' };
  const parsed = discountCodeFormSchema(undefined, clock).parse(fields);
  assert.equal(parsed.value, 15);
  assert.equal(parsed.minimumSubtotalFils, 2500);
  assert.equal(discountCodeFormSchema(undefined, clock).safeParse({ ...fields, value: '١٠١' }).success, false);
  assert.equal(orderAddressSchema.parse({ streetAddress: 'شارع ١٢', building: '٣' }).building, '3');
});

test('English money stays unchanged and Arabic money retains its currency text with Latin digits', () => {
  assert.equal(formatPrice(12345, 'en'), new Intl.NumberFormat('en-JO', {
    style: 'currency', currency: 'JOD', minimumFractionDigits: 2, maximumFractionDigits: 3,
  }).format(12.345));
  for (const text of [formatPrice(12345, 'ar'), formatPriceRange(12345, 23456, 'ar')]) {
    assert.doesNotMatch(text, nonLatin);
    assert.match(text, /12\.345/);
    assert.match(text, /د/);
  }
});

test('next-intl named formats retain Arabic month names and Latin numbers', () => {
  const format = createFormatter({ locale: 'ar', timeZone: 'Asia/Amman', formats });
  for (const text of [format.number(1234.5, 'decimal'), format.number(12.345, 'currency'),
    format.number(0.15, 'percent'), format.dateTime(new Date('2026-11-28T12:30:00Z'), 'long')]) {
    assert.doesNotMatch(text, nonLatin);
    assert.match(text, /[0-9]/);
  }
  assert.match(format.dateTime(new Date('2026-11-28T12:30:00Z'), 'long'), /[\u0600-\u06ff]/);
});

test('input normalization preserves the caret and forwards normalized text to form handlers', () => {
  const target = { value: 'شقة ١٢', selectionStart: 6, selectionEnd: 6,
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; } };
  normalizeInputDigits({ currentTarget: target });
  assert.equal(target.value, 'شقة 12');
  assert.equal(target.selectionStart, 6);
  let received;
  const input = Input({ type: 'number', onChange: (event) => { received = event.target.value; } });
  assert.equal(input.props.type, 'text');
  assert.equal(input.props.inputMode, 'decimal');
  target.value = '٢٥';
  input.props.onChange({ currentTarget: target, target });
  assert.equal(received, '25');
  const password = Input({ type: 'password', value: '١٢' });
  assert.equal(password.props.value, '١٢');
});

test('Arabic Calendar uses Latin day, week and year digits while retaining Arabic labels', () => {
  const html = renderToStaticMarkup(createElement(NextIntlClientProvider, {
    locale: 'ar', messages: {}, timeZone: 'Asia/Amman',
  }, createElement(Calendar, { defaultMonth: new Date(2026, 10, 1), showWeekNumber: true })));
  assert.doesNotMatch(html, nonLatin);
  assert.match(html, /2026/);
  assert.match(html, /[\u0600-\u06ff]/);
});
