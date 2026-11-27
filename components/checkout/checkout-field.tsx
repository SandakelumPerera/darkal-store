import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

export function CheckoutField({ id, label, error, children }: {
  id: string; label: string; error?: string; children: ReactNode;
}) {
  const t = useTranslations('Checkout');
  const key = error && t.has(`errors.${error}`) ? `errors.${error}`
    : id.includes('email') ? 'errors.emailInvalid' : id.includes('mobile') ? 'errors.mobileInvalid' : 'errors.invalidField';
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{t(key)}</p>}
    </div>
  );
}
