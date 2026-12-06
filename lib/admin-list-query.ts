import type { AdminListQuery } from '@/data/admin-page';
import { orderStatuses, paymentStatuses } from '@/data/order';
import { orderDateBounds } from '@/lib/admin-order-dates';


export class AdminListQueryError extends Error {}

export function normalizeAdminListQuery(input: AdminListQuery = {}) {
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? 10;
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1
    || (input.search?.length ?? 0) > 200) throw new AdminListQueryError('Invalid list query.');
  const category = input.category;
  return { ...input, category, page, pageSize: Math.min(pageSize, 50), search: input.search?.trim() ?? '' };
}

export function readAdminListQuery(params: URLSearchParams, kind: 'orders' | 'products') {
  const input: AdminListQuery = {};
  for (const key of ['page', 'pageSize'] as const) {
    const value = params.get(key);
    if (value !== null) {
      if (!/^\d+$/.test(value)) throw new AdminListQueryError('Invalid pagination.');
      input[key] = Number(value);
    }
  }
  input.search = params.get('search') ?? '';
  const allowed = kind === 'orders'
    ? { orderStatus: [...orderStatuses], paymentStatus: [...paymentStatuses], method: ['DELIVERY', 'PICKUP'],
      sortBy: ['reference', 'customer', 'createdAt', 'method', 'totalFils', 'orderStatus', 'paymentStatus'] }
    : {
      sortBy: ['product', 'category', 'availability', 'featured', 'createdAt'] };
  for (const [key, values] of Object.entries({ ...allowed, sortDirection: ['asc', 'desc'], locale: ['en', 'ar'] })) {
    const value = params.get(key);
    if (value) {
      if (!values.includes(value)) throw new AdminListQueryError('Invalid filter.');
      Object.assign(input, { [key]: value });
    }
  }
  if (kind === 'products' && params.get('category')) {
    const category = params.get('category')!;
    if (category.length > 150) throw new AdminListQueryError('Invalid category.');
    input.category = category;
  }
  if (kind === 'products') for (const key of ['availability', 'featured'] as const) {
    const value = params.get(key);
    if (value !== null) {
      if (!['true', 'false'].includes(value)) throw new AdminListQueryError('Invalid filter.');
      input[key] = value === 'true';
    }
  }
  if (kind === 'orders') {
    const dateMode = params.get('dateMode') ?? 'all';
    if (!['all', 'today', 'week', 'custom'].includes(dateMode)) throw new AdminListQueryError('Invalid date filter.');
    input.dateMode = dateMode as AdminListQuery['dateMode'];
    input.startDate = params.get('startDate') ?? undefined;
    input.endDate = params.get('endDate') ?? undefined;
    if (dateMode === 'custom') {
      try { orderDateBounds('custom', input.startDate, input.endDate); }
      catch { throw new AdminListQueryError('Invalid date range.'); }
    } else if (input.startDate || input.endDate) throw new AdminListQueryError('Unexpected date range.');
  }
  return normalizeAdminListQuery(input);
}

export function literalSearch(search: string) {
  return new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

export function pageBounds(total: number, requestedPage: number, pageSize: number) {
  const pageCount = Math.ceil(total / pageSize);
  const page = Math.min(requestedPage, Math.max(1, pageCount));
  return { total, page, pageCount, skip: (page - 1) * pageSize };
}
