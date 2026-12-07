import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';
import { maxProductNameLength, maxProductDescriptionLength } from '@/data/product-limits';
import { Input } from '@/components/ui/input';
import type { ProductFormState } from './product-form-schema';

type LocalizedName = 'name' | 'description';

export function LocalizedFields({ legend, name, placeholders }: {
  legend: string;
  name: LocalizedName;
  placeholders: { en: string; ar: string };
}) {
  const t = useTranslations('admin.common');
  const { register, formState: { errors } } = useFormContext<ProductFormState>();

  return (
    <fieldset className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
      <legend className="px-2 font-semibold">{legend}</legend>
      <Field label={t('english')} error={errors[`${name}En`]?.message}>
        <Input maxLength={name === 'name' ? maxProductNameLength : maxProductDescriptionLength} {...register(`${name}En`)} required placeholder={placeholders.en} aria-invalid={Boolean(errors[`${name}En`])} />
      </Field>
      <Field label={t('arabic')} error={errors[`${name}Ar`]?.message}>
        <Input maxLength={name === 'name' ? maxProductNameLength : maxProductDescriptionLength} {...register(`${name}Ar`)} required dir="rtl" placeholder={placeholders.ar} aria-invalid={Boolean(errors[`${name}Ar`])} />
      </Field>
    </fieldset>
  );
}

export function FieldMessage({ message }: { message?: string }) {
  const t = useTranslations('admin');
  if (!message) return null;
  return (
    <span role="alert" className="block text-xs font-normal text-destructive">
      {t.has(message) ? t(message) : t('common.invalidField')}
    </span>
  );
}

export function Field({ label, children, error }: { label: string; children: React.ReactNode; error?: string }) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      {label}
      {children}
      <FieldMessage message={error} />
    </label>
  );
}

export function ProductCheckbox({ label, hint, name }: {
  label: string;
  hint?: string;
  name: 'availability' | 'featured';
}) {
  const { register } = useFormContext<ProductFormState>();
  return (
    <label className="flex items-start gap-3 rounded-lg border p-3 font-medium">
      <input type="checkbox" className="mt-1 size-4 accent-[var(--brand)]" {...register(name)} />
      <span>
        {label}
        {hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}
