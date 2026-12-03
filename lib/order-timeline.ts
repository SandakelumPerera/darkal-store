import type { AdminOrder } from '@/data/admin-order';

export type OrderStage = 'placed' | 'accepted' | 'shipped' | 'completed' | 'cancelled';
export type TimelineStage = { stage: OrderStage; state: 'past' | 'current' | 'future'; at?: string };

export function orderTimeline(order: Pick<AdminOrder, 'createdAt' | 'orderStatus' | 'statusHistory' | 'method' | 'fulfillmentStatus'>): TimelineStage[] {
  const events = order.statusHistory ?? [];
  const at = (status: AdminOrder['orderStatus']) => events.find((event) => event.orderStatus === status)?.at;
  const shippedAt = events.find((event) => event.orderStatus === 'SHIPPED'
    || event.fulfillmentStatus === 'OUT_FOR_DELIVERY')?.at;
  const cancelled = order.orderStatus === 'CANCELLED';
  const accepted = !cancelled || Boolean(at('CONFIRMED'));
  const shipped = order.method === 'DELIVERY' && (!cancelled || Boolean(shippedAt))
    && (order.orderStatus !== 'COMPLETED' || Boolean(shippedAt));
  const stages: { stage: OrderStage; at?: string }[] = [
    { stage: 'placed', at: order.createdAt },
    ...(accepted ? [{ stage: 'accepted' as const, at: at('CONFIRMED') }] : []),
    ...(shipped ? [{ stage: 'shipped' as const, at: shippedAt }] : []),
    ...(cancelled ? [{ stage: 'cancelled' as const, at: at('CANCELLED') }] :
      [{ stage: 'completed' as const, at: at('COMPLETED') }]),
  ];
  const current = cancelled ? 'cancelled' : order.orderStatus === 'COMPLETED' ? 'completed'
    : order.orderStatus === 'SHIPPED' || (order.orderStatus === 'CONFIRMED'
      && order.fulfillmentStatus === 'OUT_FOR_DELIVERY') ? 'shipped'
      : order.orderStatus === 'CONFIRMED' ? 'accepted' : 'placed';
  const currentIndex = stages.findIndex(({ stage }) => stage === current);
  return stages.map((entry, index) => ({ ...entry,
    state: index < currentIndex ? 'past' : index === currentIndex ? 'current' : 'future',
  }));
}
