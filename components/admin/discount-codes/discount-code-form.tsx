import type { FormEventHandler } from 'react';
import { immediateStartValue } from '@/utils/date-time';
import { useLocale, useTranslations } from 'next-intl';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { Link } from '@/utils/i18n/routing';
import { discountCodeMaxLength, type AdminDiscountCode, type DiscountCodeValues } from '@/data/discount-code';
import { maximumDiscountExpiry } from '@/utils/discount-code';
import { AdminStatus, PendingLabel } from '../admin-status';
import { discountCodesPath } from './discount-code-api';
import { toLocalDiscountExpiry, type DiscountCodeFormValues } from './discount-code-form-schema';

type Props = {
  entry?: AdminDiscountCode;
  form: UseFormReturn<DiscountCodeFormValues, unknown, DiscountCodeValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitting: boolean;
};

function FormField({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0 space-y-2 text-sm font-medium">
      {label}
      {children}
      {error && <span role="alert" className="block text-xs font-normal text-destructive">{error}</span>}
    </label>
  );
}

export function DiscountCodeForm({ entry, form, onSubmit, submitting }: Props) {
  const t = useTranslations('admin.discount.codes');
  const period = useTranslations('ValidityPeriod');
  const common = useTranslations('admin.common');
  const locale = useLocale();
  const { register, setValue, control, formState: { errors } } = form;
  const type = useWatch({ control, name: 'type' });
  const startsAt = useWatch({ control, name: 'startsAt' });
  const maximum = entry ? maximumDiscountExpiry(new Date(entry.createdAt)) : undefined;
  const formattedMaximum = maximum && new Intl.DateTimeFormat(locale, {
    numberingSystem: 'latn',
    dateStyle: 'medium', timeStyle: 'short',
  }).format(maximum);
  const message = (key?: string) => key && (t.has(key) ? t(key) : common('invalidField'));
  const serverError = errors.root?.server?.message;

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={submitting} className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
      {serverError && <div className="mb-4"><AdminStatus kind="error">{t.has(serverError) ? t(serverError) : t('saveFailed')}</AdminStatus></div>}
      <fieldset disabled={submitting} className="grid min-w-0 gap-5 sm:grid-cols-2">
        <FormField label={t('code')} error={message(errors.code?.message)}>
          <Input required dir="ltr" maxLength={discountCodeMaxLength} autoCapitalize="characters" autoComplete="off"
            spellCheck={false} className="uppercase" aria-invalid={Boolean(errors.code)} {...register('code')} />
        </FormField>

        <FormField label={t('descriptionEn')} error={message(errors.description?.en?.message)}>
          <Input required dir="ltr" maxLength={400} aria-invalid={Boolean(errors.description?.en)}
            {...register('description.en')} />
        </FormField>
        <FormField label={t('descriptionAr')} error={message(errors.description?.ar?.message)}>
          <Input required dir="rtl" maxLength={400} aria-invalid={Boolean(errors.description?.ar)}
            {...register('description.ar')} />
        </FormField>

        <FormField label={t('type')} error={message(errors.type?.message)}>
          <select className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
            {...register('type', { onChange: () => setValue('value', '', { shouldDirty: true }) })}>
            <option value="percentage">{t('percentage')}</option>
            <option value="fixed">{t('fixed')}</option>
          </select>
        </FormField>

        <FormField label={type === 'fixed' ? t('amountJod') : t('percentageValue')} error={message(errors.value?.message)}>
          <Input required type="number" inputMode={type === 'fixed' ? 'decimal' : 'numeric'}
            min={type === 'fixed' ? '0.001' : '1'} max={type === 'fixed' ? undefined : 100} step={type === 'fixed' ? '0.001' : '1'}
            aria-invalid={Boolean(errors.value)} {...register('value')} />
        </FormField>

        <FormField label={t('minimumSubtotalJod')} error={message(errors.minimumSubtotal?.message)}>
          <Input required type="number" inputMode="decimal" min="0" step="0.001"
            aria-invalid={Boolean(errors.minimumSubtotal)} {...register('minimumSubtotal')} />
          <span className="block text-xs font-normal text-muted-foreground">{t('minimumHelp')}</span>
        </FormField>

        <fieldset className="grid min-w-0 gap-4 rounded-xl border p-4 sm:col-span-2 sm:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">{period('title')}</legend>
          <FormField label={period('availableFrom')} error={message(errors.startsAt?.message)}>
            <Controller control={control} name="startsAt" render={({ field }) => (
              <DateTimePicker {...field} value={field.value ?? ''} label={period('availableFrom')}
                placeholder={period('immediately')} disablePast disabled={submitting}
                max={maximum && toLocalDiscountExpiry(maximum)}
                onChange={(value) => setValue('startsAt', immediateStartValue(value), { shouldDirty: true, shouldValidate: true })}
                aria-invalid={Boolean(errors.startsAt)} />
            )} />
          </FormField>
          <FormField label={period('expiresAt')} error={message(errors.expiresAt?.message)}>
            <Controller control={control} name="expiresAt" render={({ field }) => (
              <DateTimePicker {...field} required label={period('expiresAt')} disablePast disabled={submitting}
                min={startsAt || undefined} max={maximum && toLocalDiscountExpiry(maximum)}
                onChange={(value) => setValue('expiresAt', value, { shouldDirty: true, shouldValidate: true })}
                aria-invalid={Boolean(errors.expiresAt)} />
            )} />
            <span className="block text-xs font-normal text-muted-foreground">
              {formattedMaximum ? t('editExpiryHelp', { date: formattedMaximum }) : t('createExpiryHelp')}
            </span>
          </FormField>
        </fieldset>

        <label className="flex items-start gap-3 self-start rounded-lg border p-3 text-sm font-medium">
          <input className="mt-0.5 size-4 accent-primary" type="checkbox" {...register('isActive')} />
          {t('active')}
        </label>
        <label className="flex items-start gap-3 self-start rounded-lg border p-3 text-sm font-medium">
          <input className="mt-0.5 size-4 accent-primary" type="checkbox" {...register('showInOrderReceipt')} />
          {t('showInOrderReceipt')}
        </label>
      </fieldset>

      <div className="mt-7 flex flex-wrap gap-2">
        <Button type="submit" disabled={submitting} className="bg-brand hover:bg-brand-hover">
          {submitting ? <PendingLabel>{t('saving')}</PendingLabel> : t('save')}
        </Button>
        <Button variant="outline" nativeButton={false} render={<Link href={discountCodesPath} replace />}>
          {common('cancel')}
        </Button>
      </div>
    </form>
  );
}
