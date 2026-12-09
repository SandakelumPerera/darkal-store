'use client';

import { useTranslations } from 'next-intl';
import { useWatch, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export function CharacterCount({ id, count, max }: { id: string; count: number; max: number }) {
  const t = useTranslations('Forms');
  return <p id={id} className="text-end text-xs tabular-nums text-muted-foreground">
    {t('characterCount', { count, max })}
  </p>;
}

export function FormCharacterCount<T extends FieldValues, Context, Output extends FieldValues>({ control, name, id, max }: {
  control: Control<T, Context, Output>; name: FieldPath<T>; id: string; max: number;
}) {
  const value = useWatch({ control, name, exact: true });
  return <CharacterCount id={id} count={typeof value === 'string' ? value.length : 0} max={max} />;
}
