import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import './register-react-modules.mjs';

const { DataTable } = await import('../components/admin/data-table/data-table.tsx');
const { useDataTable } = await import('../components/admin/data-table/use-data-table.ts');
const { Skeleton } = await import('../components/ui/skeleton.tsx');
const { DataTableActionsSkeleton } = await import('../components/admin/data-table/data-table-skeleton.tsx');

function TableHarness({ loading, data = [], pageSize, pageIndex = 0, manual = false, pageCount }) {
  const table = useDataTable({
    data,
    manualPagination: manual, manualFiltering: manual, pageCount,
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

test('admin tables accept page sizes up to fifty and cap larger initial sizes', () => {
  const data = Array.from({ length: 60 }, (_, index) => ({ name: `Record-${index + 1}` }));
  assert.equal(renderedNames(renderToStaticMarkup(createElement(TableHarness, { data, pageSize: 25 }))).length, 25);
  assert.equal(renderedNames(renderToStaticMarkup(createElement(TableHarness, { data, pageSize: 100 }))).length, 50);
});

test('manual pagination renders a supplied second page without slicing it again and uses server page counts', () => {
  const html = renderToStaticMarkup(createElement(TableHarness, {
    data: records.slice(10, 20), pageIndex: 1, manual: true, pageCount: 1000,
  }));
  assert.deepEqual(renderedNames(html), [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  assert.match(html, /aria-current="page"[^>]*>2</);
  assert.match(html, />1000</);
  assert.ok((html.match(/data-slot="pagination-link"/g) ?? []).length < 10);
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
