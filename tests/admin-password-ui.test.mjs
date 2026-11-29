import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function elements(tree, predicate) {
  if (!tree || typeof tree !== 'object') return [];
  return [...(predicate(tree) ? [tree] : []), ...[tree.props?.children].flat(Infinity).flatMap(child => elements(child, predicate))];
}
function harness(locale = 'en') {
  const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).admin.account;
  const states = [], refs = [], calls = [];
  let cursor = 0, refCursor = 0;
  let implementation = async () => {};
  const exports = {};
  const source = ts.transpileModule(readFileSync(new URL('../components/admin/admin-password-form.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  runInNewContext(source, {
    exports,
    FormData: class { constructor(form) { this.values = form.values; } get(key) { return this.values[key]; } },
    require(name) {
      if (name === 'react/jsx-runtime') return require(name);
      if (name === 'react') return {
        useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => states[index] = value]; },
        useRef(initial) { const index = refCursor++; return refs[index] ??= { current: initial }; },
      };
      if (name === 'next-intl') return { useTranslations: () => key => messages[key] };
      if (name === './admin-api') return { adminRequest: async (...args) => { calls.push(args); return implementation(...args); } };
      if (name === '@/components/ui/button') return { Button: 'Button' };
      if (name === '@/components/ui/input') return { Input: 'Input' };
      if (name === './admin-status') return { PendingLabel: 'PendingLabel' };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  const form = { values: { currentPassword: 'current-password', newPassword: 'replacement-password', confirmPassword: 'replacement-password' },
    resets: 0, reset() { this.resets++; } };
  const render = () => { cursor = 0; refCursor = 0; return exports.AdminPasswordForm(); };
  return { render, calls, form, messages, setImplementation(value) { implementation = value; },
    submit: () => render().props.onSubmit({ preventDefault() {}, currentTarget: form }) };
}

for (const locale of ['en', 'ar']) {
  test(`password form renders localized labels, password autocomplete and validation in ${locale}`, () => {
    const state = harness(locale);
    const tree = state.render();
    assert.equal(elements(tree, node => node.type === 'h1')[0].props.children, state.messages.title);
    const inputs = elements(tree, node => node.type === 'Input');
    assert.deepEqual(inputs.map(node => node.props.name), ['currentPassword', 'newPassword', 'confirmPassword']);
    assert.ok(inputs.every(node => node.props.type === 'password' && node.props.required));
    assert.equal(inputs[0].props.autoComplete, 'current-password');
    assert.equal(inputs[1].props.autoComplete, 'new-password');
    assert.equal(inputs[1].props.minLength, 12);
  });
}

test('password form blocks confirmation mismatches and preserves fields on API failures', async () => {
  const state = harness();
  state.form.values.confirmPassword = 'different-password';
  await state.submit();
  assert.equal(state.calls.length, 0);
  assert.equal(elements(state.render(), node => node.props.role === 'alert')[0].props.children, state.messages.mismatch);
  state.form.values.confirmPassword = state.form.values.newPassword;
  state.setImplementation(async () => { throw new Error('incorrect current password'); });
  await state.submit();
  assert.equal(state.form.resets, 0);
  assert.equal(elements(state.render(), node => node.props.role === 'alert')[0].props.children, state.messages.failed);
});

test('password form sends current/new passwords once while pending, resets on success and permits another change', async () => {
  const state = harness();
  let release;
  state.setImplementation(() => new Promise(resolve => { release = resolve; }));
  const pending = state.submit();
  assert.equal(elements(state.render(), node => node.type === 'Button')[0].props.disabled, true);
  await state.submit();
  assert.equal(state.calls.length, 1);
  assert.equal(state.calls[0][0], '/api/admin/account/password');
  assert.deepEqual(JSON.parse(state.calls[0][1].body), { currentPassword: 'current-password', newPassword: 'replacement-password' });
  release(); await pending;
  assert.equal(state.form.resets, 1);
  assert.equal(elements(state.render(), node => node.props.role === 'status')[0].props.children, state.messages.success);
  assert.equal(elements(state.render(), node => node.type === 'Button')[0].props.disabled, false);
  state.setImplementation(async () => {});
  await state.submit();
  assert.equal(state.calls.length, 2);
});
