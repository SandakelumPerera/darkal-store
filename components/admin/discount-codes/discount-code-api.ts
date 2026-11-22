import type { AdminDiscountCode, DiscountCodeValues } from '@/data/discount-code';
import { AdminRequestError, adminRequest } from '../admin-api';

export const discountCodesPath = '/admin/discount-codes';
const apiPath = '/api/admin/discount-codes';
type EntryResponse = { discountCode: AdminDiscountCode };

export async function listDiscountCodes(signal: AbortSignal) {
  const { discountCodes } = await adminRequest<{ discountCodes: AdminDiscountCode[] }>(apiPath, { cache: 'no-store', signal });
  return discountCodes;
}

export async function getDiscountCode(id: string, signal: AbortSignal) {
  const { discountCode } = await adminRequest<EntryResponse>(`${apiPath}/${id}`, { cache: 'no-store', signal });
  return discountCode;
}

export function saveDiscountCode(values: Omit<DiscountCodeValues, 'expiresAt'> & { expiresAt?: string }, id?: string) {
  return adminRequest<EntryResponse>(id ? `${apiPath}/${id}` : apiPath, {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
}

export function deleteDiscountCode(id: string) {
  return adminRequest(`${apiPath}/${id}`, { method: 'DELETE' });
}

export function discountRequestCode(error: unknown, fallback: string) {
  return error instanceof AdminRequestError && error.code ? error.code : fallback;
}
