import type { UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { UserRound } from 'lucide-react';
import type { CheckoutFormValues, CheckoutDetails } from '@/lib/checkout-validation';
import { Input } from '@/components/ui/input';
import { CheckoutField } from './checkout-field';

export type CheckoutFormReturn = UseFormReturn<CheckoutFormValues, unknown, CheckoutDetails>;
export function CustomerFields({ form }: { form: CheckoutFormReturn }) {
  const t = useTranslations('Checkout');
  const { register, formState: { errors } } = form;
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
              <Input id={id} className="h-12 rounded-xl text-base!" required
                type={name === 'email' ? 'email' : name === 'mobile' ? 'tel' : 'text'}
                dir={name === 'email' || name === 'mobile' ? 'ltr' : undefined}
                autoComplete={{ firstName: 'given-name', lastName: 'family-name', email: 'email', mobile: 'tel' }[name]}
                maxLength={name === 'email' ? 254 : name === 'mobile' ? 32 : 80}
                placeholder={name === 'mobile' ? '+962 79 123 4567' : undefined}
                aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : name === 'mobile' ? 'mobile-help' : undefined}
                {...register(`customer.${name}`)} />
            </CheckoutField>
          );
        })}
      </div>
      <p id="mobile-help" className="mt-4 text-sm text-muted-foreground">{t('mobileHelp')}</p>
    </section>
  );
}
