import { useTranslations } from 'next-intl';
import type { OrderStatus, PaymentStatus, FulfillmentStatus } from '@/data/admin-order';

export function OrderStatusBadge({ status }: { status: OrderStatus | PaymentStatus | FulfillmentStatus }) {
  const t = useTranslations('admin.orders.statuses');
  const color = status === 'CANCELLED' ? 'bg-destructive/10 text-destructive'
    : ['COMPLETED', 'PAID', 'FULFILLED'].includes(status) ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
    : status === 'CONFIRMED' || status === 'SHIPPED' ? 'bg-brand-soft text-brand-readable dark:bg-brand/20'
    : 'bg-muted text-muted-foreground';
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${color}`}>{t(status)}</span>;
}
