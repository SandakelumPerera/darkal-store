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

export function orderActionTarget(status: OrderStatus, action: AdminOrderAction,
  fulfillment: FulfillmentStatus = 'UNFULFILLED', method: 'DELIVERY' | 'PICKUP' = 'DELIVERY'): OrderStatus | null {
  if (action === 'OUT_FOR_DELIVERY' && status === 'CONFIRMED'
    && method === 'DELIVERY' && fulfillment !== 'OUT_FOR_DELIVERY' && fulfillment !== 'FULFILLED') return 'SHIPPED';
  if (action === 'ACCEPT' && status === 'PENDING') return 'CONFIRMED';
  if (action === 'CANCEL' && (status === 'PENDING' || status === 'CONFIRMED')) return 'CANCELLED';
  if (action === 'COMPLETE' && ((method === 'PICKUP' && status === 'CONFIRMED')
    || (method === 'DELIVERY' && (status === 'SHIPPED'
      || (status === 'CONFIRMED' && fulfillment === 'OUT_FOR_DELIVERY'))))) return 'COMPLETED';
  return null;
}
