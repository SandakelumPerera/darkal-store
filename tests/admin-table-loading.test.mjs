import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

// Extend the test runner's TypeScript support to render the actual table components.
registerHooks({
  resolve(specifier, context, nextResolve) {
    const base = specifier.startsWith('@/')
      ? new URL('../' + specifier.slice(2), import.meta.url)
      : specifier.startsWith('.') ? new URL(specifier, context.parentURL) : null;
    if (base) {
      for (const extension of ['', '.tsx', '.ts']) {
        const url = new URL(base.href + extension);
        if (existsSync(fileURLToPath(url)) && /\.(tsx|ts)$/.test(url.pathname)) {
          return { url: url.href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.tsx')) {
      const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext },
      });
      return { format: 'module', source: outputText, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { DataTable } = await import('../components/admin/data-table/data-table.tsx');
const { useDataTable } = await import('../components/admin/data-table/use-data-table.ts');
const { Skeleton } = await import('../components/ui/skeleton.tsx');
const { DataTableActionsSkeleton } = await import('../components/admin/data-table/data-table-skeleton.tsx');

function TableHarness({ loading, data = [], pageSize, pageIndex = 0 }) {
  const table = useDataTable({
    data,
    columns: [
      { accessorKey: 'name', header: 'Name' },
      { id: 'status', header: 'Status', meta: { skeleton: createElement(Skeleton, { className: 'h-6 w-16 rounded-full' }) },
        cell: () => 'Active' },
      { id: 'actions', header: 'Actions', meta: { align: 'end', skeleton: createElement(DataTableActionsSkeleton) },
        cell: () => 'Edit' },
      { accessorKey: 'hidden', header: 'Hidden' },
    ],
    initialState: { pagination: { pageIndex, ...(pageSize === undefined ? {} : { pageSize }) }, columnVisibility: { hidden: false } },
  });
  return createElement(DataTable, {
    table, loading, loadingLabel: 'Loading records', previousLabel: 'Previous', nextLabel: 'Next',
    empty: createElement('p', { role: 'status' }, 'No records'),
  });
}

test('loading renders page-sized skeleton rows with visible columns and accessible status', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, { loading: true, pageSize: 3 }));
  assert.match(html, /role="status" class="sr-only">Loading records/);
  assert.match(html, /aria-busy="true"/);
  assert.equal((html.match(/<tr[^>]*aria-hidden="true"/g) ?? []).length, 3);
  assert.equal((html.match(/data-slot="table-cell"/g) ?? []).length, 9);
  assert.equal((html.match(/data-slot="skeleton"/g) ?? []).length, 12);
  assert.match(html, /h-6 w-16 rounded-full/);
  assert.doesNotMatch(html, /Hidden|No records|>Edit</);
  assert.match(html, /disabled=""/);
});

test('loading hides existing data and pagination until loading finishes', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, {
    loading: true, pageSize: 1, data: [{ name: 'Cumin' }, { name: 'Paprika' }],
  }));
  assert.doesNotMatch(html, /Cumin|Paprika|Previous|Next/);
  assert.match(html, /data-slot="skeleton"/);
});

test('loaded rows replace skeletons and preserve pagination', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, {
    loading: false, pageSize: 1, data: [{ name: 'Cumin' }, { name: 'Paprika' }],
  }));
  assert.match(html, /Cumin/);
  assert.match(html, /Previous/);
  assert.match(html, /Next/);
  assert.doesNotMatch(html, /data-slot="skeleton"|Loading records/);
});

test('loaded empty tables retain their supplied empty or error state', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, { loading: false }));
  assert.equal(html, '<p role="status">No records</p>');
});

const records = Array.from({ length: 23 }, (_, index) => ({ name: `Record-${index + 1}` }));

function renderedNames(html) {
  return [...html.matchAll(/>Record-(\d+)</g)].map((match) => Number(match[1]));
}

test('admin tables default to ten entries and show navigation for additional pages', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, { data: records }));
  assert.deepEqual(renderedNames(html), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.match(html, /aria-label="Previous"[^>]*aria-disabled="true"/);
  assert.match(html, /aria-label="Next"[^>]*aria-disabled="false"/);
  assert.match(html, /aria-current="page"[^>]*>1</);
});

test('admin tables never initialize with more than ten entries per page', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, { data: records, pageSize: 25 }));
  assert.equal(renderedNames(html).length, 10);
});

test('second page renders the next ten entries', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, { data: records, pageIndex: 1 }));
  assert.deepEqual(renderedNames(html), [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  assert.match(html, /aria-label="Previous"[^>]*aria-disabled="false"/);
  assert.match(html, /aria-label="Next"[^>]*aria-disabled="false"/);
});

test('final page renders remaining entries and disables next navigation', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, { data: records, pageIndex: 2 }));
  assert.deepEqual(renderedNames(html), [21, 22, 23]);
  assert.match(html, /aria-label="Next"[^>]*aria-disabled="true"/);
});

test('ten or fewer entries do not need pagination controls', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, { data: records.slice(0, 10) }));
  assert.equal(renderedNames(html).length, 10);
  assert.doesNotMatch(html, /aria-label="Previous"|aria-label="Next"/);
});
