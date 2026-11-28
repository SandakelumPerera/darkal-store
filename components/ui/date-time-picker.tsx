'use client';

import { useId, useState, type Ref } from 'react';
import { ChevronDownIcon, Clock2Icon, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { parseLocalDateInput, toLocalDateInput } from '@/utils/local-date-input';
import { dateTimeMinimum, sameLocalDay, selectDateTime, type DateTimeLimits } from '@/utils/date-time';

type Props = DateTimeLimits & {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  ref?: Ref<HTMLButtonElement>;
  label: string;
  placeholder?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  'aria-invalid'?: boolean;
};

/** Single date/time input composed around the unchanged shadcn Calendar. */
export function DateTimePicker({ value, onChange, onBlur, ref, label, placeholder, name,
  required = false, disabled = false, disablePast = false, min, max, 'aria-invalid': invalid }: Props) {
  const locale = useLocale();
  const t = useTranslations('DateTimePicker');
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [draftDate, setDraftDate] = useState<Date>();
  const timeLabelId = useId();
  // Keep the date selected while the user edits an incomplete time.
  const date = value ? parseLocalDateInput(`${value.slice(0, 10)}T00:00`) : draftDate;
  const timestamp = parseLocalDateInput(value);
  const limits = { disablePast, min, max };
  const minimum = dateTimeMinimum(limits, now);
  const maximum = max ? parseLocalDateInput(max) : undefined;
  const time = value.includes('T') ? value.split('T')[1] : draftDate ? toLocalDateInput(now).split('T')[1] : '';
  const display = timestamp ? new Intl.DateTimeFormat(locale, {
    numberingSystem: 'latn', dateStyle: 'medium', timeStyle: 'medium', hour12: false,
  }).format(timestamp) : date ? new Intl.DateTimeFormat(locale, {
    numberingSystem: 'latn', dateStyle: 'medium',
  }).format(date) : placeholder ?? t('chooseDate');

  return (
    <div className="flex min-w-0 gap-2" data-slot="date-time-picker">
      <input type="hidden" name={name} value={value} disabled={disabled} />
      <Popover open={open && !disabled} onOpenChange={(next) => {
        setNow(new Date());
        setOpen(next);
        if (!next) { setDraftDate(undefined); onBlur?.(); }
      }}>
        <PopoverTrigger render={
          <Button ref={ref} type="button" variant="outline" disabled={disabled}
            aria-label={`${label}: ${display}`} aria-required={required} aria-invalid={invalid}
            className="min-w-0 flex-1 justify-between font-normal" onBlur={onBlur} />
        }>
          <span className="truncate">{display}</span>
          <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0" />
        </PopoverTrigger>
        <PopoverContent align="start" dir={locale === 'ar' ? 'rtl' : 'ltr'}
          className="w-auto max-w-[calc(100vw-2rem)] gap-0 overflow-hidden rounded-xl p-0">
          <PopoverTitle className="sr-only">{label}</PopoverTitle>
          <Calendar mode="single" selected={date} defaultMonth={date ?? now}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            disabled={[
              ...(minimum ? [{ before: new Date(minimum.getFullYear(), minimum.getMonth(), minimum.getDate()) }] : []),
              ...(maximum ? [{ after: maximum }] : []),
            ]}
            onSelect={(selected) => {
              if (!selected || disabled) return;
              const current = new Date();
              const next = selectDateTime(selected, value, limits, current);
              setNow(current);
              if (next !== undefined) { setDraftDate(selected); onChange(next); onBlur?.(); }
            }} />
          <div className="space-y-2 border-t bg-card p-3">
            <span id={timeLabelId} className="text-sm font-medium">{t('time')}</span>
            <div className="relative" dir="ltr">
              <Clock2Icon aria-hidden="true" className="pointer-events-none absolute start-2.5 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="time" lang="en" dir="ltr" step="0.001" value={time}
                disabled={disabled || !date} aria-labelledby={timeLabelId} aria-invalid={invalid}
                min={date && minimum && sameLocalDay(date, minimum) ? toLocalDateInput(minimum).split('T')[1] : undefined}
                max={date && maximum && sameLocalDay(date, maximum) ? toLocalDateInput(maximum).split('T')[1] : undefined}
                className="w-full appearance-none rounded-lg ps-9 tabular-nums [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                onBlur={onBlur} onChange={(event) => {
                  if (!date || disabled) return;
                  const next = `${toLocalDateInput(date).slice(0, 10)}T${event.target.value}`;
                  const parsed = parseLocalDateInput(next);
                  const current = new Date();
                  const lower = dateTimeMinimum(limits, current);
                  setNow(current);
                  if (parsed && ((lower && parsed < lower) || (maximum && parsed > maximum))) return;
                  onChange(next);
                }} />
            </div>
          </div>
        </PopoverContent>
      </Popover>
      {!required && value && <Button type="button" variant="ghost" size="icon" disabled={disabled}
        aria-label={`${t('clear')}: ${label}`} onClick={() => { setDraftDate(undefined); onChange(''); onBlur?.(); }}>
        <X aria-hidden="true" />
      </Button>}
    </div>
  );
}
