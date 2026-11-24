'use client';

import { Info, TicketPercent, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';

export function CartNotices({ compact = false }: { compact?: boolean }) {
  const t = useTranslations('Cart');
  return (
    <ul className={`text-sm text-muted-foreground ${compact ? 'space-y-2 leading-5' : 'space-y-3 leading-relaxed'}`}>
      {([
        [Info, 'priceNotice'], [TicketPercent, 'couponNotice'], [Truck, 'deliveryNotice'],
      ] as const).map(([Icon, message]) => <li key={message} className="flex items-start gap-2.5">
        <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span>{t(message)}</span>
      </li>)}
    </ul>
  );
}
