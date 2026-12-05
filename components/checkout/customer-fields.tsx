import type { UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { UserRound } from 'lucide-react';
import { useEffect } from 'react';
import { useWatch } from 'react-hook-form';
import { validCustomerEmail } from '@/lib/order-validation';
import type { CheckoutFormValues, CheckoutDetails } from '@/lib/checkout-validation';
import { Input } from '@/components/ui/input';
import { CheckoutField } from './checkout-field';

export type CheckoutFormReturn = UseFormReturn<CheckoutFormValues, unknown, CheckoutDetails>;
export function CustomerFields({ form }: { form: CheckoutFormReturn }) {
  const t = useTranslations('Checkout');
  const { register, control, setValue, formState: { errors } } = form;
  const email = useWatch({ control, name: 'customer.email' });
  const emailValid = validCustomerEmail(email);
  useEffect(() => {
    if (!emailValid && form.getValues('emailOrderSummary')) {
      setValue('emailOrderSummary', false, { shouldDirty: true, shouldValidate: true });
    }
  }, [emailValid, form, setValue]);
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7" aria-labelledby="customer-heading">
      <h2 id="customer-heading" className="mb-6 flex items-center gap-3 text-xl font-semibold">
        <UserRound aria-hidden className="size-5 text-brand-readable" />{t('customer')}
      </h2>
      <div className="grid gap-5 sm:grid-cols-2">
        {(['firstName', 'lastName', 'email', 'mobile'] as const).map((name) => {
          const id = `checkout-${name}`;
          const error = errors.customer?.[name]?.message;
          return (
            <CheckoutField key={name} id={id} label={t(name)} error={error}>
              <Input id={id} className="h-12 rounded-xl text-base!" required={name !== 'email'}
                type={name === 'email' ? 'email' : name === 'mobile' ? 'tel' : 'text'}
                dir={name === 'email' || name === 'mobile' ? 'ltr' : undefined}
                autoComplete={{ firstName: 'given-name', lastName: 'family-name', email: 'email', mobile: 'tel' }[name]}
                maxLength={name === 'email' ? 254 : name === 'mobile' ? 32 : 80}
                placeholder={name === 'mobile' ? '+962 79 123 4567' : undefined}
                aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : name === 'mobile' ? 'mobile-help' : undefined}
                {...register(`customer.${name}`, name === 'email' ? { onChange: event => {
                  if (!validCustomerEmail(event.target.value)) setValue('emailOrderSummary', false, { shouldDirty: true, shouldValidate: true });
                } } : undefined)} />
            </CheckoutField>
          );
        })}
      </div>
      <p id="mobile-help" className="mt-4 text-sm text-muted-foreground">{t('mobileHelp')}</p>
      <div className="mt-5 flex flex-col gap-4">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4" disabled={!emailValid} {...register('emailOrderSummary')} />
          <span className={!emailValid ? 'text-muted-foreground' : undefined}>{t('emailOrderSummary')}</span>
        </label>
        {errors.emailOrderSummary && <p role="alert" className="text-sm text-destructive">{t('errors.emailPreferenceRequiresEmail')}</p>}
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4" {...register('whatsappOrderUpdates')} />
          <span>{t('whatsappOrderUpdates')}</span>
        </label>
        <p className="text-xs text-muted-foreground">{t('whatsappNote')}</p>
      </div>
    </section>
  );
}
