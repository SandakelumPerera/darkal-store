import { CheckIcon, CircleIcon, TruckIcon, XIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { AdminOrder } from '@/data/admin-order';
import { orderTimeline } from '@/lib/order-timeline';
import { OrderStatusBadge } from './order-status';
import { Timeline, TimelineContent, TimelineDate, TimelineHeader, TimelineIndicator,
  TimelineItem, TimelineSeparator, TimelineTitle } from '@/components/reui/timeline';

export function OrderLifecycle({ order }: { order: AdminOrder }) {
  const t = useTranslations('admin.orders');
  const locale = useLocale();
  const stages = orderTimeline(order);
  const current = stages.findIndex((stage) => stage.state === 'current') + 1;
  return <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-label={t('lifecycle')}>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold">{t('lifecycle')}</h2>
      <OrderStatusBadge status={order.orderStatus} />
    </div>
    <Timeline value={current} className="max-w-2xl" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      {stages.map(({ stage, state, at }, index) => {
        const cancelled = stage === 'cancelled';
        return <TimelineItem step={index + 1} key={stage} className="min-h-20">
          <TimelineHeader>
            <TimelineIndicator className={`rtl:-right-6 rtl:left-auto rtl:translate-x-1/2 ${cancelled ? 'border-destructive bg-destructive text-destructive-foreground'
              : state === 'future' ? 'border-muted-foreground/40 bg-background text-muted-foreground'
                : 'border-primary bg-primary text-primary-foreground'}`}>
              {cancelled ? <XIcon className="size-3" /> : state === 'future' ? <CircleIcon className="size-2" />
                : stage === 'shipped' && state === 'current' ? <TruckIcon className="size-3" />
                  : <CheckIcon className="size-3" />}
            </TimelineIndicator>
            <TimelineTitle className={cancelled ? 'text-destructive' : state === 'future' ? 'text-muted-foreground' : 'text-foreground'}>
              {t(`timeline.${stage}`)}
            </TimelineTitle>
          </TimelineHeader>
          {at && <TimelineDate dateTime={at}>{new Intl.DateTimeFormat(locale, {
            numberingSystem: 'latn', dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Amman',
          }).format(new Date(at))}</TimelineDate>}
          <TimelineContent>{t(`timeline.${stage}Description`)}</TimelineContent>
          <TimelineSeparator className={`rtl:-right-6 rtl:left-auto rtl:translate-x-1/2 ${cancelled ? 'bg-destructive/30' : ''}`} />
        </TimelineItem>;
      })}
    </Timeline>
  </section>;
}
