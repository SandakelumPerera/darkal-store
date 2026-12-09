import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFormContext, useFormState } from 'react-hook-form';
import { maxProductNameLength, maxProductDescriptionLength, maxProductNotesLength } from '@/data/product-limits';
import { FormCharacterCount } from '@/components/shared/character-count';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { normalizeInputDigits } from '@/utils/input-digits';
import type { ProductFormState } from './product-form-schema';

const fieldLimits = { name: maxProductNameLength, description: maxProductDescriptionLength, notes: maxProductNotesLength };

export function LocalizedFields({ legend, name, placeholders }: {
  legend: string;
  name: keyof typeof fieldLimits;
  placeholders: { en: string; ar: string };
}) {
  const t = useTranslations('admin.common');
  const { control, register } = useFormContext<ProductFormState>();
  const { errors } = useFormState({ control, name: [`${name}En`, `${name}Ar`], exact: true });
  const id = useId();
  const max = fieldLimits[name];

  return (
    <fieldset className="grid min-w-0 gap-4 rounded-xl border p-4 md:grid-cols-2">
      <legend className="px-2 font-semibold">{legend}</legend>
      {(['En', 'Ar'] as const).map((language) => {
        const english = language === 'En';
        const field = `${name}${language}` as const;
        const error = errors[field]?.message;
        const counterId = `${id}-${language}-count`;
        const props = {
          ...register(field), maxLength: max, required: name !== 'notes',
          dir: english ? 'ltr' : 'rtl', placeholder: placeholders[english ? 'en' : 'ar'],
          'aria-invalid': Boolean(error),
        };
        return (
          <Field key={language} label={t(english ? 'english' : 'arabic')} error={error}>
            {name === 'name' ? <Input {...props} /> : <>
              <Textarea {...props} rows={3} className="min-h-24" onInputCapture={normalizeInputDigits} aria-describedby={counterId} />
              <FormCharacterCount control={control} name={field} id={counterId} max={max} />
            </>}
          </Field>
        );
      })}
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
    <label className="flex min-w-0 flex-col gap-2 text-sm font-medium" data-invalid={Boolean(error) || undefined}>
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
