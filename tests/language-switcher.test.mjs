import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../components/shared/language-switcher.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
});

for (const [locale, pathname, search, label, accessibleLabel, target] of [
  ['en', '/about', '', 'العربية', 'Switch to Arabic', 'ar'],
  ['ar', '/products', '?category=spices&page=2', 'EN', 'التبديل إلى الإنجليزية', 'en'],
]) {
  test(`language control switches from ${locale} and preserves ${pathname}`, () => {
    const calls = [];
    const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')).Controls;
    const exports = {};
    runInNewContext(outputText, {
      exports,
      window: { location: { search } },
      require(name) {
        if (name === 'react') return { useTransition: () => [false, action => action()] };
        if (name === 'react/jsx-runtime') return require(name);
        if (name === 'next-intl') return { useLocale: () => locale, useTranslations: () => key => messages[key] };
        if (name === '@/components/ui/button') return { Button: 'button' };
        if (name === '@/utils/i18n/routing') return {
          usePathname: () => pathname,
          useRouter: () => ({ replace: (...args) => calls.push(args) }),
        };
        throw new Error(`Unexpected import: ${name}`);
      },
    });
    const button = exports.LanguageSwitcher();
    assert.equal(button.type, 'button');
    assert.equal(button.props.children, label);
    assert.equal(button.props['aria-label'], accessibleLabel);
    assert.equal(button.props.lang, target);
    button.props.onClick();
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], `${pathname}${search}`);
    assert.equal(calls[0][1].locale, target);
  });
}
