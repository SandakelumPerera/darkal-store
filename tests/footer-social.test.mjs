import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../components/shared/footer.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
});

function nodes(tree) {
  if (!tree || typeof tree !== 'object') return [];
  return [tree, ...[tree.props?.children].flat(Infinity).flatMap(nodes)];
}

function footer(social) {
  const exports = {};
  const messages = JSON.parse(readFileSync(new URL('../messages/en.json', import.meta.url), 'utf8')).Footer;
  runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === 'react/jsx-runtime') return require(name);
      if (name === 'next-intl') return { useLocale: () => 'en', useTranslations: () => key => messages[key] };
      if (name === 'lucide-react') return { Mail: 'Mail', MessageCircle: 'MessageCircle', Phone: 'Phone' };
      if (name === '@/utils/i18n/routing') return { Link: 'Link' };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return nodes(exports.Footer({
    storeName: 'Darkal Store', contact: { email: '', phone: '', whatsapp: '', address: { en: '', ar: '' } }, social,
  }));
}

test('social icons remain visible without configured URLs and never use placeholder links', () => {
  const elements = footer({ instagram: '', facebook: '', youtube: '', tiktok: '' });
  const disabled = elements.filter(node => node.props?.role === 'img');
  assert.equal(disabled.length, 4);
  assert.deepEqual(disabled.map(node => node.props['aria-label'].split(':')[0]),
    ['Instagram', 'Facebook', 'YouTube', 'TikTok']);
  assert.equal(elements.filter(node => node.type === 'a' && node.props.href === '#').length, 0);
});

test('configured social icons become secure external links', () => {
  const elements = footer({ instagram: 'https://instagram.com/example', facebook: '', youtube: '', tiktok: '' });
  const instagram = elements.find(node => node.type === 'a' && node.props['aria-label'] === 'Instagram');
  assert.equal(instagram.props.href, 'https://instagram.com/example');
  assert.equal(instagram.props.target, '_blank');
  assert.equal(instagram.props.rel, 'noopener noreferrer');
  assert.equal(elements.filter(node => node.props?.role === 'img').length, 3);
});
