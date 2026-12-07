import { useWatch } from 'react-hook-form';
import { CharacterCount } from '@/components/shared/character-count';
import { useTranslations } from 'next-intl';
import { normalizeInputDigits } from '@/utils/input-digits';
import { Banknote, NotebookPen } from 'lucide-react';
import type { FormEventHandler } from 'react';
import type { PublicDeliveryConfig } from '@/data/delivery';
import { maxOrderNotesLength } from '@/data/order';
import { CustomerFields, type CheckoutFormReturn } from './customer-fields';
import { FulfillmentFields } from './fulfillment-fields';
import { CheckoutField } from './checkout-field';

export function CheckoutForm({ form, config, submit, disabled }: {
  form: CheckoutFormReturn; config: PublicDeliveryConfig; submit: FormEventHandler<HTMLFormElement>; disabled: boolean;
}) {
  const t = useTranslations('Checkout');
  const notes = useWatch({ control: form.control, name: 'notes' }) ?? '';
  const error = form.formState.errors.notes?.message;
  return (
    <form id="guest-checkout" noValidate onSubmit={submit} aria-busy={form.formState.isSubmitting} className="min-w-0">
      <fieldset disabled={disabled} className="min-w-0 space-y-6">
        <legend className="sr-only">{t('title')}</legend>
        <CustomerFields form={form} />
        <FulfillmentFields form={form} config={config} />
        <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
          <h2 className="flex items-center gap-3 text-xl font-semibold"><NotebookPen aria-hidden className="size-5 text-brand-readable" />{t('notesHeading')}</h2>
          <CheckoutField id="checkout-notes" label={t('notes')} error={error}>
            <textarea id="checkout-notes" rows={3} maxLength={maxOrderNotesLength}
              onInputCapture={normalizeInputDigits}
              className="w-full resize-y rounded-xl border border-input bg-transparent p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder={t('notesPlaceholder')} aria-invalid={Boolean(error)}
              aria-describedby={error ? 'checkout-notes-count checkout-notes-error' : 'checkout-notes-count'} {...form.register('notes')} />
            <CharacterCount id="checkout-notes-count" count={notes.length} max={maxOrderNotesLength} />
          </CheckoutField>
        </section>
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7" aria-labelledby="payment-heading">
          <h2 id="payment-heading" className="mb-4 text-xl font-semibold">{t('payment')}</h2>
          <div className="flex items-start gap-3 rounded-xl border border-brand/30 bg-brand-soft p-4 dark:bg-brand/15">
            <Banknote aria-hidden className="mt-1 size-6 shrink-0 text-brand-readable" />
            <div><p className="font-semibold">{t('cod')}</p><p className="mt-1 text-sm text-muted-foreground">{t('codHelp')}</p></div>
          </div>
        </section>
      </fieldset>
    </form>
  );
}
