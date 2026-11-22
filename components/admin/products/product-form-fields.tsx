import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';

export function LocalizedFields({
  legend,
  english,
  arabic,
  englishPlaceholder,
  arabicPlaceholder,
  onEnglish,
  onArabic,
}: {
  legend: string;
  english: string;
  arabic: string;
  englishPlaceholder: string;
  arabicPlaceholder: string;
  onEnglish: (value: string) => void;
  onArabic: (value: string) => void;
}) {
  const t = useTranslations('admin');
  return (
    <fieldset className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
      <legend className="px-2 font-semibold">{legend}</legend>
      <Field label={t('english')}>
        <Input
          required
          placeholder={englishPlaceholder}
          value={english}
          onChange={(event) => onEnglish(event.target.value)}
        />
      </Field>
      <Field label={t('arabic')}>
        <Input
          dir="rtl"
          required
          placeholder={arabicPlaceholder}
          value={arabic}
          onChange={(event) => onArabic(event.target.value)}
        />
      </Field>
    </fieldset>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}

export function Checkbox({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-3 rounded-lg border p-3 font-medium">
      <input
        type="checkbox"
        className="mt-1 size-4 accent-[var(--brand)]"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        {label}
        {hint && (
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}
