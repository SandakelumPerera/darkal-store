import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);

// Exercise component event handlers without mounting Next's router or UI portals.
function loadComponent(filename, mocks) {
  const source = readFileSync(new URL(`../components/admin/${filename}.tsx`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require: name => mocks[name] ?? (name === 'react/jsx-runtime'
      ? require(name) : new Proxy({}, { get: (_, key) => key })),
    window: mocks.window,
    AbortController,
  });
  return exports;
}

function findElement(tree, type) {
  if (!tree || typeof tree !== 'object') return;
  if (tree.type === type) return tree;
  for (const child of [tree.props?.children].flat(Infinity)) {
    const found = findElement(child, type);
    if (found) return found;
  }
}

const react = {
  useEffect() {},
  useRef: value => ({ current: value }),
};

for (const locale of ['en', 'ar']) {
  test(`logout requests confirmation for the ${locale} client homepage without ending the session`, () => {
    const routes = [];
    const { AdminWorkspace } = loadComponent('admin-workspace', {
      react: { ...react, useState: value => [value === null ? true : value, () => {}] },
      'next-intl': { useLocale: () => locale, useTranslations: () => key => key },
      '@/utils/i18n/routing': {
        useRouter: () => ({ replace: path => routes.push(path) }),
        usePathname: () => '/admin/products',
      },
      './admin-api': {}, // No logout API is available before confirmation.
    });
    const tree = AdminWorkspace({ children: null });
    findElement(tree, 'Button').props.onClick();
    assert.deepEqual(routes, [`/admin/products?signoutTo=%2F${locale}`]);
  });
}

function navigationHarness({ fail = false } = {}) {
  const events = [];
  const { AdminNavigationGuard } = loadComponent('admin-navigation-guard', {
    react: { ...react, useState: value => [value, () => {}] },
    'next/navigation': {
      usePathname: () => '/en/admin/products',
      useRouter: () => ({ replace: path => events.push(`replace:${path}`) }),
      useSearchParams: () => new URLSearchParams('signoutTo=%2Fen'),
    },
    'next-intl': { useTranslations: () => key => key },
    './admin-api': {
      async deleteAdminSession() {
        events.push('delete');
        if (fail) throw new Error('Session deletion failed');
      },
    },
    '@/components/ui/toast': { toast: { add: () => events.push('error') } },
    window: { location: { assign: path => events.push(`navigate:${path}`) } },
  });
  const suspense = AdminNavigationGuard({ children: null });
  return { tree: suspense.props.children.type({ children: null }), events };
}

test('confirmation deletes the admin session before navigating to the client page', async () => {
  const { tree, events } = navigationHarness();
  assert.equal(findElement(tree, 'AlertDialog').props.open, true);
  await findElement(tree, 'AlertDialogAction').props.onClick();
  assert.deepEqual(events, ['delete', 'navigate:/en']);
});

test('cancelling keeps the admin signed in and removes the confirmation destination', () => {
  const { tree, events } = navigationHarness();
  findElement(tree, 'AlertDialog').props.onOpenChange(false);
  assert.deepEqual(events, ['replace:/en/admin/products']);
});

test('failed sign-out keeps the admin on the current page and shows an error', async () => {
  const { tree, events } = navigationHarness({ fail: true });
  await findElement(tree, 'AlertDialogAction').props.onClick();
  assert.deepEqual(events, ['delete', 'error']);
});
