'use client';

import { useTranslations } from 'next-intl';

export function CharacterCount({ id, count, max }: { id: string; count: number; max: number }) {
  const t = useTranslations('Forms');
  return <p id={id} className="text-end text-xs tabular-nums text-muted-foreground">
    {t('characterCount', { count, max })}
  </p>;
}
