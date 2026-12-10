'use client';

import { useTranslations } from 'next-intl';
import type { DeliverySettingsValues } from '@/data/delivery';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { PendingLabel, AdminStatus } from '../admin-status';
import { deliveryPath } from './delivery-api';
import { useSettingsForm } from './use-settings-form';
import { DeliveryField, DeliveryHeader } from './delivery-field';

export function SettingsForm({ entry }: { entry: DeliverySettingsValues }) {
  const t = useTranslations('admin.delivery');
  const common = useTranslations('admin.common');
  const { form, submit } = useSettingsForm(entry);
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <>
      <DeliveryHeader title={t('settings')} />
      <form
        noValidate
        onSubmit={submit}
        aria-busy={isSubmitting}
        className="space-y-6 rounded-2xl border bg-card p-5 sm:p-7"
      >
        {errors.root?.server && (
          <AdminStatus kind="error">{t('saveFailed')}</AdminStatus>
        )}
        <fieldset disabled={isSubmitting} className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-semibold">{t('freeDelivery')}</legend>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              {...register('freeDeliveryEnabled')}
            />
            {t('freeDeliveryEnabled')}
          </label>
          <DeliveryField
            label={t('thresholdJod')}
            error={errors.freeDeliveryThresholdFils?.message}
          >
            <Input
              required
              type="number"
              dir="ltr"
              inputMode="decimal"
              min="0"
              step="0.001"
              {...register('freeDeliveryThresholdFils')}
              aria-invalid={Boolean(errors.freeDeliveryThresholdFils)}
            />
            <span className="block text-xs text-muted-foreground">
              {t('thresholdHelp')}
            </span>
          </DeliveryField>
        </fieldset>
        <fieldset disabled={isSubmitting} className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-semibold">{t('pickup')}</legend>
          <label className="flex items-center gap-3 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              {...register('pickupEnabled')}
            />
            {t('pickupEnabled')}
          </label>
          {(['name', 'address', 'instructions'] as const).flatMap((field) =>
            (['en', 'ar'] as const).map((locale) => {
              const path = `pickupLocation.${field}.${locale}` as const;
              const error = errors.pickupLocation?.[field]?.[locale];
              return (
                <DeliveryField
                  key={path}
                  label={t(`${field}${locale === 'en' ? 'En' : 'Ar'}`)}
                  error={error?.message}
                >
                  <Input
                    dir={locale === 'ar' ? 'rtl' : 'ltr'}
                    placeholder={t(`pickup${field[0].toUpperCase()}${field.slice(1)}${locale === 'en' ? 'En' : 'Ar'}Placeholder`)}
                    {...register(path)}
                    aria-invalid={Boolean(error)}
                    maxLength={
                      field === 'name' ? 100 : field === 'address' ? 500 : 1000
                    }
                  />
                </DeliveryField>
              );
            }),
          )}
          <p className="text-xs text-muted-foreground sm:col-span-2">
            {t('pickupHelp')}
          </p>
        </fieldset>
        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <PendingLabel>{t('saving')}</PendingLabel>
            ) : (
              t('save')
            )}
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={deliveryPath} />}
          >
            {common('cancel')}
          </Button>
        </div>
      </form>
    </>
  );
}
