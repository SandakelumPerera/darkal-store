import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { parseLocalDateInput, toLocalDateInput } from '../utils/local-date-input.ts';
import { dateTimeMinimum, sameLocalDay, selectDateTime, immediateStartValue } from '../utils/date-time.ts';

const require = createRequire(import.meta.url);
const { outputText } = ts.transpileModule(readFileSync(new URL('../components/ui/date-time-picker.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
});
const now = new Date(2030, 4, 3, 14, 35, 27, 123);
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now.getTime()])); }
}
function picker(props = {}, locale = 'en') {
  const changes = [];
  let index = 0;
  const mocks = {
    react: { useState: (initial) => [index++ === 0 ? true : typeof initial === 'function' ? initial() : initial, () => {}], useId: () => 'time-label' },
    'next-intl': { useLocale: () => locale, useTranslations: () => (key) => key },
    '@/utils/local-date-input': { parseLocalDateInput, toLocalDateInput },
    '@/utils/date-time': { dateTimeMinimum, sameLocalDay, selectDateTime },
  };
  const exports = {};
  runInNewContext(outputText, { exports, Date: FixedDate, require: (name) => mocks[name]
    ?? (name === 'react/jsx-runtime' ? require(name) : new Proxy({}, { get: (_, key) => key })) });
  return { changes, tree: exports.DateTimePicker({ value: '', label: 'Expiry', onChange: (value) => changes.push(value), ...props }) };
}
function findAll(tree, type) {
  if (!tree || typeof tree !== 'object') return [];
  return [...(tree.type === type ? [tree] : []), ...[tree.props?.children].flat(Infinity).flatMap((child) => findAll(child, type))];
}

test('single picker keeps existing time precision and uses local current time for new selections', () => {
  assert.equal(selectDateTime(new Date(2030, 4, 8), '', {}, now), '2030-05-08T14:35:27.123');
  assert.equal(selectDateTime(new Date(2030, 4, 8), '2030-05-05T10:20:30.456', {}, now), '2030-05-08T10:20:30.456');
  const { tree, changes } = picker();
  const calendar = findAll(tree, 'Calendar')[0];
  assert.equal(calendar.props.mode, 'single');
  assert.equal(calendar.props.disabled.length, 0);
  calendar.props.onSelect(new Date(2020, 0, 1));
  assert.equal(changes[0], '2020-01-01T14:35:27.123');
  assert.equal(findAll(tree, 'p').length, 0);
});

test('disablePast is optional and blocks past dates and times when enabled by a form', () => {
  assert.equal(selectDateTime(new Date(2030, 4, 2), '', { disablePast: true }, now), undefined);
  assert.equal(selectDateTime(new Date(2030, 4, 3), '2030-05-02T10:00', { disablePast: true }, now), toLocalDateInput(now));
  const { tree, changes } = picker({ disablePast: true, value: '2030-05-03T15:00' });
  const calendar = findAll(tree, 'Calendar')[0];
  assert.equal(calendar.props.disabled[0].before.getTime(), new Date(2030, 4, 3).getTime());
  calendar.props.onSelect(new Date(2030, 4, 2));
  assert.equal(changes.length, 0);
  const time = findAll(tree, 'Input')[0];
  assert.equal(time.props.min, '14:35:27.123');
  time.props.onChange({ target: { value: '13:00' } });
  assert.equal(changes.length, 0);
  time.props.onChange({ target: { value: '16:00' } });
  assert.equal(changes[0], '2030-05-03T16:00');
});

test('calendar and time share one popup, and limits constrain dates and same-day times', () => {
  const { tree } = picker({ value: '2030-05-05T14:00', min: '2030-05-05T12:00', max: '2030-05-05T16:00' });
  const popup = findAll(tree, 'PopoverContent')[0];
  const time = findAll(popup, 'Input')[0];
  assert.equal(time.props.type, 'time');
  assert.equal(time.props.min, '12:00');
  assert.equal(time.props.max, '16:00');
  assert.equal(time.props.step, '0.001');
  assert.equal(findAll(popup, 'Clock2Icon').length, 1);
  assert.equal(selectDateTime(new Date(2030, 4, 5), '2030-05-04T18:00', { max: '2030-05-05T16:00' }, now), '2030-05-05T16:00');
  assert.equal(selectDateTime(new Date(2030, 4, 6), '', { max: '2030-05-05T16:00' }, now), undefined);
});

test('Arabic picker preserves RTL and Latin numbers; optional clear removes only its own value', () => {
  const { tree, changes } = picker({ value: '2030-05-05T14:35' }, 'ar');
  assert.equal(findAll(tree, 'PopoverContent')[0].props.dir, 'rtl');
  assert.equal(findAll(tree, 'Calendar')[0].props.dir, 'rtl');
  assert.equal(findAll(tree, 'Input')[0].props.dir, 'ltr');
  const label = findAll(tree, 'PopoverTrigger')[0].props.render.props['aria-label'];
  assert.doesNotMatch(label, /[\u0660-\u0669]/);
  assert.match(label, /2030/);
  findAll(tree, 'Button')[0].props.onClick();
  assert.deepEqual(changes, ['']);
  assert.equal(findAll(picker({ required: true, value: '2030-05-05T14:35' }).tree, 'Button').length, 0);
});

test('disabled picker blocks editing and current start selections represent immediate availability', () => {
  const { tree } = picker({ disabled: true });
  assert.equal(findAll(tree, 'Popover')[0].props.open, false);
  assert.equal(findAll(tree, 'PopoverTrigger')[0].props.render.props.disabled, true);
  assert.equal(findAll(tree, 'Input')[0].props.disabled, true);
  assert.equal(immediateStartValue(toLocalDateInput(now), now.getTime()), '');
  assert.equal(immediateStartValue('2030-05-05T10:00', now.getTime()), '2030-05-05T10:00');
});
