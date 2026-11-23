import assert from 'node:assert/strict';
import test from 'node:test';
import { countdownParts } from '../utils/countdown.ts';

const now = Date.parse('2026-11-23T00:00:00Z');

test('countdown returns hours, minutes and seconds matching the reference', () => {
  const target = new Date(now + (8 * 3600 + 45 * 60 + 30) * 1000);
  assert.deepEqual(countdownParts(target.toISOString(), now), {
    days: 0, hours: 8, minutes: 45, seconds: 30, ended: false,
  });
});

test('countdown splits multiple days into days and remaining hours', () => {
  assert.deepEqual(countdownParts(new Date(now + 49 * 3600 * 1000), now), {
    days: 2, hours: 1, minutes: 0, seconds: 0, ended: false,
  });
});

test('countdown rolls over days at the exact boundary', () => {
  const target = new Date(now + 86400 * 1000);
  assert.deepEqual(countdownParts(target, now), {
    days: 1, hours: 0, minutes: 0, seconds: 0, ended: false,
  });
  assert.deepEqual(countdownParts(target, now + 1000), {
    days: 0, hours: 23, minutes: 59, seconds: 59, ended: false,
  });
});

test('countdown reaches zero exactly at expiry and never goes negative', () => {
  const target = new Date(now + 1000).toISOString();
  assert.equal(countdownParts(target, now + 999).seconds, 1);
  for (const time of [now + 1000, now + 10000]) {
    assert.deepEqual(countdownParts(target, time), { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true });
  }
});

test('invalid targets are treated as ended instead of displaying NaN', () => {
  assert.deepEqual(countdownParts('invalid', now), { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true });
});
