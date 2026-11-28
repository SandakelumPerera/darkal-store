import type { OrderSnapshot } from '@/lib/order-snapshot-validation';
import type { orderStatuses, paymentStatuses, fulfillmentStatuses } from '@/data/order';

export type OrderStatus = typeof orderStatuses[number];
export type PaymentStatus = typeof paymentStatuses[number];
export type FulfillmentStatus = typeof fulfillmentStatuses[number];
export type AdminOrderRow = {
  reference: string;
  customer: { firstName: string; lastName: string };
  createdAt: string;
  method: 'DELIVERY' | 'PICKUP';
  totalFils: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
};
export type AdminOrder = AdminOrderRow & {
  snapshot: OrderSnapshot;
  fulfillmentStatus: FulfillmentStatus;
  currency: 'JOD';
  paymentMethod: 'COD';
  updatedAt: string;
  revision: number;
  statusHistory: {
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    fulfillmentStatus: FulfillmentStatus;
    at: string;
    actor: 'SYSTEM' | 'ADMIN';
  }[];
};
export const adminOrderActions = ['ACCEPT', 'OUT_FOR_DELIVERY', 'CANCEL', 'COMPLETE'] as const;
export type AdminOrderAction = typeof adminOrderActions[number];

export function orderActionTarget(status: OrderStatus, action: AdminOrderAction, fulfillment: FulfillmentStatus = 'UNFULFILLED'): OrderStatus | null {
  if (action === 'OUT_FOR_DELIVERY' && status === 'CONFIRMED'
    && fulfillment !== 'OUT_FOR_DELIVERY' && fulfillment !== 'FULFILLED') return 'CONFIRMED';
  if (action === 'ACCEPT' && status === 'PENDING') return 'CONFIRMED';
  if (action === 'CANCEL' && (status === 'PENDING' || status === 'CONFIRMED')) return 'CANCELLED';
  if (action === 'COMPLETE' && status === 'CONFIRMED') return 'COMPLETED';
  return null;
}
