import assert from 'node:assert/strict';
import test from 'node:test';
import { discountCodeAvailability } from '../utils/discount-code.ts';

const now = Date.parse('2026-12-03T12:00:00.000Z');
const code = { code: 'SAVE10', type: 'percentage', value: 10,
  minimumSubtotalFils: 1000, isActive: true,
  startsAt: new Date(now - 1000), expiresAt: new Date(now + 1000) };

test('public discount validity shares checkout availability rules', () => {
  assert.equal(discountCodeAvailability(code, now), null);
  assert.equal(discountCodeAvailability({ ...code, isActive: false }, now), 'codeDisabled');
  assert.equal(discountCodeAvailability({ ...code, startsAt: new Date(now + 1) }, now), 'codeDisabled');
  assert.equal(discountCodeAvailability({ ...code, expiresAt: new Date(now) }, now), 'codeExpired');
  assert.equal(discountCodeAvailability({ ...code, value: 101 }, now), 'codeInvalid');
  assert.equal(discountCodeAvailability({ ...code, minimumSubtotalFils: -1 }, now), 'codeInvalid');
});
