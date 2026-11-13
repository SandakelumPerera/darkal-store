import { BadgeCheck, Headphones, ShieldCheck, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';

const benefits = [
  { key: 'delivery', icon: Truck },
  { key: 'privacy', icon: ShieldCheck },
  { key: 'service', icon: Headphones },
  { key: 'quality', icon: BadgeCheck },
] as const;

export default function QualityCardsSet() {
  const t = useTranslations('QualityCards');

  return (
    <section aria-label={t('label')} className="bg-background py-3 md:py-10">
      <ul className="mx-auto grid w-full max-w-[1366px] grid-cols-2 gap-2 px-2.5 md:gap-8 md:px-8 lg:grid-cols-4 lg:gap-6">
        {benefits.map(({ key, icon: Icon }) => (
          <li key={key} className="min-w-0">
            <Card className="h-full rounded-xl border border-border bg-muted/20 py-2 shadow-none ring-0 dark:bg-card md:rounded-none md:border-0 md:bg-transparent md:py-0 md:dark:bg-transparent">
              <CardContent className="flex-row items-center gap-2 px-2 md:gap-4 md:px-0">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-emerald-500 dark:bg-muted dark:text-emerald-400 md:size-16 md:rounded-2xl">
                  <Icon aria-hidden="true" className="size-4 md:size-8" strokeWidth={2} />
                </div>
                <div className="min-w-0 space-y-1 text-start">
                  <CardTitle>
                    <h2 className="text-xs font-semibold leading-5 text-brand dark:text-foreground md:text-sm">
                      {t(`${key}.title`)}
                    </h2>
                  </CardTitle>
                  <CardDescription className="hidden text-[13px] leading-[18px] text-foreground/85 md:block">
                    {t(`${key}.description`)}
                  </CardDescription>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
