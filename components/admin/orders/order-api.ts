import type { AdminOrder, AdminOrderAction, AdminOrderRow } from '@/data/admin-order';
import { AdminRequestError, adminRequest } from '../admin-api';
import type { AdminPage } from '@/data/admin-page';

export const ordersPath = '/admin/orders';
export type OrderNotificationRow = {
  key: string; event: string; channel: 'email' | 'whatsapp'; recipientType: 'admin' | 'customer';
  status: 'pending' | 'sending' | 'accepted' | 'delivered' | 'failed' | 'skipped'; attempts: number; lastFailure: string | null;
};
const api = '/api/admin/orders';
export async function listOrders(signal: AbortSignal, params = new URLSearchParams()) {
  return adminRequest<AdminPage<AdminOrderRow>>(`${api}?${params}`, { signal, cache: 'no-store' });
}
export async function getOrder(reference: string, signal: AbortSignal) {
  return (await adminRequest<{ order: AdminOrder }>(`${api}/${encodeURIComponent(reference)}`, {
    signal, cache: 'no-store',
  })).order;
}
export async function getOrderNotifications(reference: string, signal: AbortSignal) {
  return (await adminRequest<{ notifications: OrderNotificationRow[] }>(
    `${api}/${encodeURIComponent(reference)}/notifications`, { signal, cache: 'no-store' },
  )).notifications;
}
export async function updateOrder(reference: string, action: AdminOrderAction, revision: number) {
  return (await adminRequest<{ order: AdminOrder }>(`${api}/${encodeURIComponent(reference)}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, revision }), cache: 'no-store',
  })).order;
}
export function orderErrorCode(error: unknown, fallback = 'loadFailed') {
  return error instanceof AdminRequestError && error.code ? error.code : fallback;
}
