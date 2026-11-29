'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminRequest } from './admin-api';
import { PendingLabel } from './admin-status';

export function AdminPasswordForm() {
  const t = useTranslations('admin.account');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'success' | 'failed' | 'mismatch' | null>(null);
  const pending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get('newPassword') !== data.get('confirmPassword')) { setStatus('mismatch'); return; }
    pending.current = true;
    setBusy(true);
    setStatus(null);
    try {
      await adminRequest('/api/admin/account/password', { method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: data.get('currentPassword'), newPassword: data.get('newPassword') }),
      });
      form.reset();
      setStatus('success');
    } catch { setStatus('failed'); } finally { pending.current = false; setBusy(false); }
  }

  return (
    <form onSubmit={submit} aria-busy={busy} className="max-w-md space-y-5 rounded-2xl border bg-card p-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('description')}</p>
      </div>
      <label className="block space-y-2 text-sm font-medium">{t('currentPassword')}
        <Input name="currentPassword" type="password" autoComplete="current-password" required disabled={busy} />
      </label>
      <label className="block space-y-2 text-sm font-medium">{t('newPassword')}
        <Input name="newPassword" type="password" autoComplete="new-password" minLength={12} required disabled={busy} />
      </label>
      <label className="block space-y-2 text-sm font-medium">{t('confirmPassword')}
        <Input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} required disabled={busy} />
      </label>
      {status && <p role={status === 'success' ? 'status' : 'alert'} className="text-sm">{t(status)}</p>}
      <Button type="submit" disabled={busy}>{busy ? <PendingLabel>{t('saving')}</PendingLabel> : t('title')}</Button>
    </form>
  );
}
