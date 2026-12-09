import { useLocale, useTranslations } from 'next-intl';
import { measuringUnits } from '@/utils/product-units';
import { maxProductOptions } from '@/data/product-limits';
import { parseLocalizedNumber } from '@/utils/digits';
import { immediateStartValue } from '@/utils/date-time';
import {
  Controller,
  useFieldArray,
  useFormContext,
  useFormState,
  useWatch,
} from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import {
  calculateOptionPrice,
  parseOptionPriceInput,
  validPercentage,
} from '@/utils/option-pricing';
import { formatPrice } from '@/utils/money';
import { Field, FieldMessage } from './product-form-fields';
import { createPriceOption } from './product-form-data';
import type { PriceOption, ProductFormState } from './product-form-schema';

const optionColumns = 'grid min-w-0 grid-cols-[repeat(3,minmax(0,1fr))_2rem] items-start gap-2';

export function ProductOptions() {
  const t = useTranslations('admin.product');
  const { control } = useFormContext<ProductFormState>();
  const { errors } = useFormState({ control, name: 'options' });
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'options',
  });

  return (
    <fieldset className="flex min-w-0 flex-col items-start gap-3 rounded-xl border p-3 sm:p-4">
      <legend className="px-2 font-semibold">{t('quantitiesAndPrices')}</legend>
      <FieldMessage
        message={errors.options?.root?.message ?? errors.options?.message}
      />
      <div className="flex w-full min-w-0 flex-col gap-3">
        <div className={optionColumns} aria-hidden="true">
          <span className="text-sm font-medium">{t('optionColumn')}</span>
          <span className="text-sm font-medium">{t('unitColumn')}</span>
          <span className="text-sm font-medium">{t('priceColumn')}</span>
        </div>
        {fields.map((field, index) => (
          <ProductOption
            key={field.id}
            index={index}
            remove={fields.length > 1 ? () => remove(index) : undefined}
          />
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={fields.length >= maxProductOptions}
        onClick={() => append(createPriceOption())}
      >
        <Plus data-icon="inline-start" /> {t('addOption')}
      </Button>
    </fieldset>
  );
}

function ProductOption({
  index,
  remove,
}: {
  index: number;
  remove?: () => void;
}) {
  const t = useTranslations('admin.product');
  const discount = useTranslations('admin.discount');
  const period = useTranslations('ValidityPeriod');
  const {
    control,
    register,
    setValue,
  } = useFormContext<ProductFormState>();
  const path = `options.${index}` as const;
  const { errors, isSubmitting } = useFormState({ control, name: path });
  const option = useWatch({ control, name: path });
  const error = errors.options?.[index];
  const legacy = Boolean(
    option?.originalQuantity && !option?.unit && !option?.quantity,
  );

  return (
    <div className={optionColumns}>
      <div className="min-w-0">
        <Input
          type="number"
          min="0"
          step="any"
          required={!legacy}
          aria-label={t('quantity')}
          placeholder={t('quantityPlaceholder')}
          aria-invalid={Boolean(error?.quantity)}
          {...register(`${path}.quantity`)}
        />
        <FieldMessage message={error?.quantity?.message} />
      </div>
      <div className="min-w-0">
        <select
          aria-label={t('measuringUnit')}
          aria-invalid={Boolean(error?.unit)}
          className="h-9 w-full min-w-0 truncate rounded-md border bg-background px-1 text-sm sm:px-2.5"
          {...register(`${path}.unit`)}
        >
          {legacy && <option value="">{t('keepLegacyMeasurement')}</option>}
          {option?.unit &&
            !measuringUnits.includes(
              option.unit as (typeof measuringUnits)[number],
            ) && <option value={option.unit}>{option.unit}</option>}
          {measuringUnits.map((unit) => (
            <option key={unit} value={unit}>
              {t(`units.${unit}`)}
            </option>
          ))}
        </select>
        <FieldMessage message={error?.unit?.message} />
      </div>
      <div className="min-w-0">
        <Input
          required
          type="number"
          min="0"
          step="0.001"
          aria-label={t('price')}
          placeholder={t('pricePlaceholder')}
          aria-invalid={Boolean(error?.price)}
          {...register(`${path}.price`)}
        />
        <FieldMessage message={error?.price?.message} />
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={!remove}
        aria-label={t('removeOption')}
        onClick={remove}
      >
        <Trash2 aria-hidden />
      </Button>
      {legacy && <p className="col-span-full break-words text-sm">
        {t('legacyMeasurement')}: <b>{option.originalQuantity}</b>
      </p>}
      <div className="col-span-full flex min-w-0 flex-col gap-2 text-sm">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" {...register(`${path}.enabled`)} />
          {discount('enableDiscount')}
        </label>
        {option?.enabled && (
          <div className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-2">
            <Field
              label={discount('discountPercentage')}
              error={
                error?.percentage?.message ??
                (!validPercentage(parseLocalizedNumber(option.percentage))
                  ? 'discount.invalidPercentage'
                  : undefined)
              }
            >
              <Input
                type="number"
                min={1}
                max={99}
                step={1}
                required
                placeholder={discount('percentagePlaceholder')}
                aria-invalid={Boolean(error?.percentage)}
                {...register(`${path}.percentage`)}
              />
            </Field>
            <fieldset className="col-span-full grid min-w-0 gap-3 rounded-xl border p-3 sm:grid-cols-2">
              <legend className="px-1 text-sm font-semibold">
                {period('title')}
              </legend>
              <Field
                label={period('availableFrom')}
                error={error?.startsAt?.message}
              >
                <Controller
                  control={control}
                  name={`${path}.startsAt`}
                  render={({ field }) => (
                    <DateTimePicker
                      {...field}
                      value={field.value ?? ''}
                      label={period('availableFrom')}
                      placeholder={period('immediately')}
                      disablePast
                      disabled={isSubmitting}
                      onChange={(value) =>
                        setValue(
                          `${path}.startsAt`,
                          immediateStartValue(value),
                          { shouldDirty: true, shouldValidate: true },
                        )
                      }
                      aria-invalid={Boolean(error?.startsAt)}
                    />
                  )}
                />
              </Field>
              <Field label={period('expiresAt')} error={error?.expiry?.message}>
                <Controller
                  control={control}
                  name={`${path}.expiry`}
                  render={({ field }) => (
                    <DateTimePicker
                      {...field}
                      value={option.indefinite ? '' : field.value}
                      required={!option.indefinite}
                      label={period('expiresAt')}
                      placeholder={
                        option.indefinite ? discount('noExpiration') : undefined
                      }
                      disablePast
                      min={option.startsAt || undefined}
                      disabled={isSubmitting || option.indefinite}
                      onChange={(value) =>
                        setValue(`${path}.expiry`, value, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      aria-invalid={Boolean(error?.expiry)}
                    />
                  )}
                />
              </Field>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" {...register(`${path}.indefinite`)} />
                {discount('noExpiration')}
              </label>
            </fieldset>
            <PricePreview option={option} />
          </div>
        )}
      </div>
    </div>
  );
}

function PricePreview({ option }: { option: PriceOption }) {
  const t = useTranslations('admin.discount');
  const locale = useLocale();
  const original = parseOptionPriceInput(option.price);
  if (!option.price || original === undefined) return null;
  const price = calculateOptionPrice(original, {
    isActive: option.enabled,
    startsAt: option.startsAt ? new Date(option.startsAt) : null,
    percentage: parseLocalizedNumber(option.percentage),
    expiresAt: option.indefinite ? null : new Date(option.expiry),
  });

  return (
    <p aria-live="polite" className="sm:col-span-2">
      {t('sellingPrice')}{' '}
      {price.hasDiscount && (
        <del className="text-muted-foreground">
          {formatPrice(original, locale)}
        </del>
      )}{' '}
      <strong>{formatPrice(price.finalPrice, locale)}</strong>
    </p>
  );
}
