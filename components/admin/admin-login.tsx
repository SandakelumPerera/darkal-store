'use client';

import type { FormEventHandler } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { PendingLabel } from './admin-status';

export function AdminLogin({ onSubmit, busy }: { onSubmit: FormEventHandler<HTMLFormElement>; busy: boolean }) {
  const t = useTranslations('admin.auth');

  return (
    <section className="mx-auto grid min-h-screen max-w-md place-items-center px-4 py-16">
      <form onSubmit={onSubmit} aria-busy={busy} className="w-full space-y-5 rounded-2xl border bg-card p-7 shadow-sm">
        <div className="space-y-1">
          <p className="text-sm font-medium text-brand-readable">{t('privateArea')}</p>
          <h1 className="text-2xl font-semibold">{t('signInTitle')}</h1>
          <p className="text-sm text-muted-foreground">{t('signInDescription')}</p>
        </div>
        <label className="block space-y-2 text-sm font-medium">
          {t('username')}
          <Input name="username" autoComplete="username" required autoFocus />
        </label>
        <label className="block space-y-2 text-sm font-medium">
          {t('password')}
          <Input name="password" type="password" autoComplete="current-password" required />
        </label>
        <Button type="submit" disabled={busy} className="w-full bg-brand hover:bg-brand-hover">{busy ? <PendingLabel>{t('signingIn')}</PendingLabel> : t('signIn')}</Button>
      </form>
    </section>
  );
}
