import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../components/contact-form.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
});

function find(tree, predicate) {
  if (!tree || typeof tree !== 'object') return;
  if (predicate(tree)) return tree;
  for (const child of [tree.props?.children].flat(Infinity)) {
    const result = find(child, predicate);
    if (result) return result;
  }
}

function harness(locale) {
  const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).Contact;
  const state = [];
  let cursor = 0;
  const exports = {};
  const notifications = [];
  const mocks = {
    react: {
      useRef(initial) {
        const index = cursor++;
        return state[index] ??= { current: initial };
      },
      useState(initial) {
        const index = cursor++;
        if (!(index in state)) state[index] = initial;
        return [state[index], value => { state[index] = value; }];
      },
    },
    'next-intl': { useTranslations: () => key => {
      assert.equal(typeof messages[key], 'string', `Missing ${locale} translation: ${key}`);
      return messages[key];
    } },
    '@/components/ui/button': { Button: 'button' },
    '@/components/ui/input': { Input: 'input' },
    '@/components/ui/textarea': { Textarea: 'textarea' },
    '@/components/ui/card': Object.fromEntries(['Card', 'CardHeader', 'CardContent', 'CardDescription'].map(key => [key, key])),
    '@/components/ui/toast': { toast: { add: notification => notifications.push(notification) } },
    '@/utils/i18n/routing': { Link: 'Link' },
    'lucide-react': { Send: 'Send' },
  };
  runInNewContext(outputText, {
    exports, require: name => mocks[name] ?? require(name),
    fetch: (...args) => globalThis.fetch(...args),
    FormData: class {
      constructor(form) { this.values = form.values; }
      get(key) { return this.values[key] ?? null; }
      [Symbol.iterator]() { return Object.entries(this.values)[Symbol.iterator](); }
    },
  });
  const form = {
    values: { firstName: ' Visitor ', lastName: ' Example ', email: 'visitor@example.com', phone: '', message: 'مرحباً' },
    resets: 0,
    reset() { this.resets++; },
  };
  const render = () => { cursor = 0; return exports.ContactForm(); };
  const submit = () => find(render(), node => node.type === 'form').props.onSubmit({ preventDefault() {}, currentTarget: form });
  return { render, submit, form, messages, notifications };
}

for (const locale of ['en', 'ar']) {
  test(`contact form submits, blocks duplicate clicks and resets only on success (${locale})`, async (t) => {
    const view = harness(locale);
    let finish;
    const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, '/api/contact');
      assert.equal(options.method, 'POST');
      assert.deepEqual(JSON.parse(options.body), {
        name: 'Visitor Example', email: view.form.values.email, phone: '', subject: 'Contact inquiry', message: view.form.values.message,
      });
      return new Promise(resolve => { finish = resolve; });
    });
    const pending = view.submit();
    await view.submit();
    assert.equal(fetch.mock.callCount(), 1);
    assert.equal(find(view.render(), node => node.type === 'fieldset').props.disabled, true);
    assert.ok(find(view.render(), node => node.type === 'button').props.children.includes(view.messages.sending));
    finish(new Response(null, { status: 200 }));
    await pending;
    assert.equal(view.form.resets, 1);
    assert.deepEqual(view.notifications.map(({ type, title }) => [type, title]), [['success', view.messages.success]]);
    assert.equal(find(view.render(), node => node.props?.role === 'status').props.children, view.messages.success);
    assert.equal(find(view.render(), node => node.type === 'fieldset').props.disabled, false);
  });

  test(`contact form retains drafts and localizes validation, rate and network failures (${locale})`, async (t) => {
    const view = harness(locale);
    const fetch = t.mock.method(globalThis, 'fetch');
    for (const [status, key] of [[400, 'invalidRequest'], [429, 'rateLimited'], [503, 'error'], [0, 'error']]) {
      fetch.mock.mockImplementation(async () => {
        if (!status) throw new Error('Network offline');
        return new Response(null, { status });
      });
      await view.submit();
      assert.equal(view.form.resets, 0);
      assert.equal(view.notifications.at(-1).type, 'error');
      assert.equal(view.notifications.at(-1).title, view.messages[key]);
      assert.equal(find(view.render(), node => node.props?.role === 'alert').props.children, view.messages[key]);
      assert.equal(find(view.render(), node => node.type === 'fieldset').props.disabled, false);
    }
  });
}
