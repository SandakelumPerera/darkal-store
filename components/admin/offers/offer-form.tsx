import { FormCharacterCount } from '@/components/shared/character-count';
import type { FormEventHandler } from 'react';
import { immediateStartValue } from '@/utils/date-time';
import { normalizeInputDigits } from '@/utils/input-digits';
import { useTranslations } from 'next-intl';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import type { AdminProduct } from '@/data/admin-product';
import { maxDescriptionLength } from '@/data/form-limits';
import type {
  AdminBundleOffer,
  BundlePricingProduct,
} from '@/data/bundle-offer';
import { Link } from '@/utils/i18n/routing';
import { AdminStatus, PendingLabel } from '../admin-status';
import { offersPath } from './offer-api';
import { OfferField } from './offer-field';
import type { OfferFormValues } from './offer-form-schema';
import { OfferImageField } from './offer-image-field';
import { OfferItems } from './offer-items';
import { OfferPricePreview } from './offer-price-preview';

export function OfferForm({
  offer,
  products,
  pricingProducts,
  submitting,
  onSubmit,
}: {
  offer?: AdminBundleOffer;
  products: AdminProduct[];
  pricingProducts: ReadonlyMap<string, BundlePricingProduct>;
  submitting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  const t = useTranslations('admin.offers');
  const common = useTranslations('admin.common');
  const period = useTranslations('ValidityPeriod');
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = useFormContext<OfferFormValues>();
  const startsAt = useWatch({ control, name: 'startsAt' });
  const serverError = errors.root?.server?.message;

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-busy={submitting}
      className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"
    >
      {serverError && (
        <div className="mb-4">
          <AdminStatus kind="error">
            {t.has(serverError) ? t(serverError) : t('saveFailed')}
          </AdminStatus>
        </div>
      )}
      <fieldset disabled={submitting} className="min-w-0 space-y-6">
        {offer && (
          <p className="text-sm text-muted-foreground">
            {t('code')}:{' '}
            <bdi className="font-medium text-foreground">{offer.code}</bdi>
          </p>
        )}
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {(['en', 'ar'] as const).map((language) => (
            <OfferField
              key={language}
              label={t(language === 'en' ? 'titleEn' : 'titleAr')}
              error={errors.title?.[language]?.message}
            >
              <Input
                required
                dir={language === 'ar' ? 'rtl' : 'ltr'}
                maxLength={200}
                placeholder={t(language === 'en' ? 'titlePlaceholderEn' : 'titlePlaceholderAr')}
                aria-invalid={Boolean(errors.title?.[language])}
                {...register(`title.${language}`)}
              />
            </OfferField>
          ))}
          {(['en', 'ar'] as const).map((language) => (
            <OfferField
              key={language}
              label={t(language === 'en' ? 'descriptionEn' : 'descriptionAr')}
              error={errors.description?.[language]?.message}
            >
              <Textarea
                required
                dir={language === 'ar' ? 'rtl' : 'ltr'}
                maxLength={maxDescriptionLength}
                className="min-h-24"
                rows={3}
                placeholder={t(language === 'en' ? 'descriptionPlaceholderEn' : 'descriptionPlaceholderAr')}
                onInputCapture={normalizeInputDigits}
                aria-describedby={`offer-description-${language}-count`}
                aria-invalid={Boolean(errors.description?.[language])}
                {...register(`description.${language}`)}
              />
              <FormCharacterCount
                control={control}
                name={`description.${language}`}
                id={`offer-description-${language}-count`}
                max={maxDescriptionLength}
              />
            </OfferField>
          ))}
        </div>

        <OfferItems products={products} />
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <OfferField label={t('discountJod')} error={errors.discount?.message}>
            <Input
              required
              type="number"
              inputMode="decimal"
              min="0"
              step="0.001"
              placeholder={t('discountPlaceholder')}
              aria-invalid={Boolean(errors.discount)}
              {...register('discount')}
            />
          </OfferField>
          <fieldset className="grid min-w-0 gap-4 rounded-xl border p-4 sm:col-span-2 sm:grid-cols-2">
            <legend className="px-1 text-sm font-semibold">
              {period('title')}
            </legend>
            <OfferField
              label={period('availableFrom')}
              error={errors.startsAt?.message}
            >
              <Controller
                control={control}
                name="startsAt"
                render={({ field }) => (
                  <DateTimePicker
                    {...field}
                    value={field.value ?? ''}
                    label={period('availableFrom')}
                    placeholder={period('immediately')}
                    disablePast
                    disabled={submitting}
                    onChange={(value) =>
                      setValue('startsAt', immediateStartValue(value), {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    aria-invalid={Boolean(errors.startsAt)}
                  />
                )}
              />
            </OfferField>
            <OfferField
              label={period('expiresAt')}
              error={errors.expiresAt?.message}
            >
              <Controller
                control={control}
                name="expiresAt"
                render={({ field }) => (
                  <DateTimePicker
                    {...field}
                    label={period('expiresAt')}
                    placeholder={t('noExpiry')}
                    disablePast
                    min={startsAt || undefined}
                    disabled={submitting}
                    onChange={(value) =>
                      setValue('expiresAt', value, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    aria-invalid={Boolean(errors.expiresAt)}
                  />
                )}
              />
            </OfferField>
          </fieldset>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              {...register('isActive')}
            />
            {t('active')}
          </label>
        </div>
        <OfferPricePreview products={pricingProducts} />
        <OfferImageField imageUrl={offer?.imageUrl} />
      </fieldset>

      <div className="mt-7 flex flex-wrap gap-2">
        <Button
          type="submit"
          disabled={submitting}
          className="bg-brand hover:bg-brand-hover"
        >
          {submitting ? <PendingLabel>{t('saving')}</PendingLabel> : t('save')}
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={offersPath} replace />}
        >
          {common('cancel')}
        </Button>
      </div>
    </form>
  );
}
