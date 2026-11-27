import { Controller, useWatch } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import { MapPin, Store, Truck } from 'lucide-react';
import type { PublicDeliveryConfig } from '@/data/delivery';
import { formatPrice } from '@/utils/money';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { CheckoutFormReturn } from './customer-fields';
import { CheckoutField } from './checkout-field';

export function FulfillmentFields({ form, config }: { form: CheckoutFormReturn; config: PublicDeliveryConfig }) {
  const t = useTranslations('Checkout');
  const locale = useLocale();
  const language = locale === 'ar' ? 'ar' : 'en';
  const method = useWatch({ control: form.control, name: 'method' });
  const { register, formState: { errors } } = form;
  const pickup = config.pickupLocation;
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7" aria-labelledby="fulfillment-heading">
      <h2 id="fulfillment-heading" className="mb-6 flex items-center gap-3 text-xl font-semibold">
        <Truck aria-hidden className="size-5 text-brand-readable" />{t('fulfillment')}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t('fulfillment')}>
        {(['DELIVERY', 'PICKUP'] as const).map((value) => {
          const available = value === 'DELIVERY' ? Boolean(config.cities.length) : config.pickupEnabled;
          const Icon = value === 'DELIVERY' ? Truck : Store;
          return (
            <label key={value} className={`flex min-h-20 items-center gap-3 rounded-xl border p-4 text-sm
              ${method === value ? 'border-brand bg-brand-soft dark:bg-brand/15' : ''}
              ${available ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
              <input type="radio" value={value} disabled={!available} className="size-4 accent-brand"
                {...register('method')} /><Icon aria-hidden className="size-5 shrink-0" />
              <span><span className="block font-semibold">{t(value)}</span>
                <span className="text-muted-foreground">{t(available ? value === 'DELIVERY' ? 'deliveryHelp' : 'pickupHelp' : 'unavailable')}</span>
              </span>
            </label>
          );
        })}
      </div>
      {method === 'PICKUP' ? pickup && config.pickupEnabled && (
        <div className="mt-5 space-y-2 rounded-xl bg-muted/50 p-4" data-slot="pickup-location">
          <p className="flex items-center gap-2 font-semibold"><MapPin aria-hidden className="size-4" />{pickup.name[language]}</p>
          <p className="whitespace-pre-line text-sm">{pickup.address[language]}</p>
          {pickup.instructions[language] && <p className="whitespace-pre-line text-sm text-muted-foreground">{pickup.instructions[language]}</p>}
        </div>
      ) : (
        <div className="mt-6 space-y-5" data-slot="delivery-address">
          <CheckoutField id="checkout-city" label={t('city')} error={errors.cityIdentifier?.message}>
            <Controller control={form.control} name="cityIdentifier" render={({ field }) => (
              <Select value={field.value || null} onValueChange={(value) => field.onChange(value ?? '')}
                items={config.cities.map((city) => ({ value: city.identifier, label: `${city.name[language]} · ${formatPrice(city.feeFils, locale)}` }))}>
                <SelectTrigger id="checkout-city" onBlur={field.onBlur} ref={field.ref}
                  className="h-12! w-full rounded-xl text-base" aria-invalid={Boolean(errors.cityIdentifier)}
                  aria-describedby={errors.cityIdentifier ? 'checkout-city-error' : undefined}>
                  <SelectValue placeholder={t('chooseCity')} />
                </SelectTrigger>
                <SelectContent align="start">{config.cities.map((city) => (
                  <SelectItem key={city.identifier} value={city.identifier}>
                    {city.name[language]} · {formatPrice(city.feeFils, locale)}
                  </SelectItem>
                ))}</SelectContent>
              </Select>
            )} />
          </CheckoutField>
          <div className="grid gap-5 sm:grid-cols-2">
            {(['streetAddress', 'building', 'apartment', 'landmark'] as const).map((name) => {
              const id = `checkout-${name}`;
              const error = errors.deliveryAddress?.[name]?.message;
              return (
                <div key={name} className={name === 'streetAddress' || name === 'landmark' ? 'sm:col-span-2' : undefined}>
                  <CheckoutField id={id} label={t(name)} error={error}>
                    <Input id={id} className="h-12 rounded-xl text-base!" aria-invalid={Boolean(error)}
                      required={name === 'streetAddress' || name === 'building'}
                      maxLength={{ streetAddress: 300, building: 50, apartment: 50, landmark: 500 }[name]}
                      autoComplete={name === 'streetAddress' ? 'address-line1' : name === 'apartment' ? 'address-line2' : undefined}
                      aria-describedby={error ? `${id}-error` : undefined} {...register(`deliveryAddress.${name}`)} />
                  </CheckoutField>
                </div>
              );
            })}
          </div>
          {config.freeDeliveryEnabled && config.freeDeliveryThresholdFils !== null && (
            <p className="text-sm text-muted-foreground">{t('freeDeliveryThreshold', { amount: formatPrice(config.freeDeliveryThresholdFils, locale) })}</p>
          )}
        </div>
      )}
    </section>
  );
}
