'use client';

import { useTranslations } from 'next-intl';
import type { AdminDeliveryCity } from '@/data/delivery';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { PendingLabel, AdminStatus } from '../admin-status';
import { deliveryPath } from './delivery-api';
import { useCityForm } from './use-city-form';
import { DeliveryField, DeliveryHeader } from './delivery-field';

export function CityForm({ entry }: { entry?: AdminDeliveryCity }) {
  const t = useTranslations('admin.delivery');
  const common = useTranslations('admin.common');
  const { form, submit } = useCityForm(entry);
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <>
      <DeliveryHeader title={t(entry ? 'edit' : 'create')} />
      <form
        noValidate
        onSubmit={submit}
        aria-busy={isSubmitting}
        className="rounded-2xl border bg-card p-5 sm:p-7"
      >
        {errors.root?.server && (
          <AdminStatus kind="error">{t('saveFailed')}</AdminStatus>
        )}
        <fieldset disabled={isSubmitting} className="grid min-w-0 gap-5 sm:grid-cols-2">
          {(['en', 'ar'] as const).map((locale) => (
            <DeliveryField
              key={locale}
              label={t(locale === 'en' ? 'nameEn' : 'nameAr')}
              error={errors.name?.[locale]?.message}
            >
              <Input
                required
                dir={locale === 'ar' ? 'rtl' : 'ltr'}
                maxLength={100}
                placeholder={t(locale === 'en' ? 'cityNameEnPlaceholder' : 'cityNameArPlaceholder')}
                {...register(`name.${locale}`)}
                aria-invalid={Boolean(errors.name?.[locale])}
              />
            </DeliveryField>
          ))}
          <DeliveryField label={t('feeJod')} error={errors.feeFils?.message}>
            <Input
              required
              type="number"
              dir="ltr"
              inputMode="decimal"
              min="0"
              step="0.001"
              placeholder={t('feePlaceholder')}
              {...register('feeFils')}
              aria-invalid={Boolean(errors.feeFils)}
            />
          </DeliveryField>
        </fieldset>
        <div className="mt-7 flex gap-2">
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
