'use client';

import { CharacterCount } from '@/components/shared/character-count';
import { useRef, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Spinner } from '@/components/ui/spinner';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import { Send } from 'lucide-react';
import { Link } from '@/utils/i18n/routing';

export function ContactForm() {
  const t = useTranslations('Contact');
  const [message, setMessage] = useState('');
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<'success' | 'error' | 'rateLimited' | 'invalidRequest' | null>(null);

  function notify(status: 'success' | 'error' | 'rateLimited' | 'invalidRequest') {
    setStatus(status);
    toast.add({ type: status === 'success' ? 'success' : 'error', title: t(status) });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const data = {
      name: `${String(fields.get('firstName') ?? '').trim()} ${String(fields.get('lastName') ?? '').trim()}`.trim(),
      email: String(fields.get('email') ?? '').trim(),
      phone: String(fields.get('phone') ?? '').trim(),
      subject: 'Contact inquiry',
      message: String(fields.get('message') ?? '').trim(),
    };
    submitting.current = true;
    setPending(true);
    setStatus(null);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (response.ok) {
        form.reset();
        setMessage('');
        notify('success');
      } else {
        notify(response.status === 429 ? 'rateLimited' : response.status === 400 ? 'invalidRequest' : 'error');
      }
    } catch {
      notify('error');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <Card className="h-full rounded-2xl shadow-sm">
      <CardHeader className="gap-2">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('formTitle')}</h2>
        <CardDescription className="leading-relaxed">{t('formDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-5" aria-busy={pending}>
          <fieldset disabled={pending} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(['firstName', 'lastName'] as const).map((name) => (
                <div key={name} className="space-y-2">
                  <label htmlFor={`contact-${name}`} className="block text-sm font-medium">{t(name)}</label>
                  <Input id={`contact-${name}`} name={name} required maxLength={49}
                    autoComplete={name === 'firstName' ? 'given-name' : 'family-name'}
                    placeholder={t(`${name}Placeholder`)} className="min-h-11 rounded-lg bg-muted/40 dark:bg-input/30" />
                </div>
              ))}
            </div>
            {([
              ['email', 'email', 254, 'email'],
              ['phone', 'tel', 40, 'tel'],
            ] as const).map(([name, type, maxLength, autoComplete]) => (
              <div key={name} className="space-y-2">
                <label htmlFor={`contact-${name}`} className="block text-sm font-medium">{t(name)}</label>
                <Input id={`contact-${name}`} name={name} type={type} maxLength={maxLength}
                  autoComplete={autoComplete} required={name !== 'phone'}
                  placeholder={t(`${name}Placeholder`)} dir="ltr"
                  className="min-h-11 rounded-lg bg-muted/40 text-start dark:bg-input/30" />
              </div>
            ))}
            <div className="space-y-2">
              <label htmlFor="contact-message" className="block text-sm font-medium">{t('message')}</label>
              <Textarea id="contact-message" name="message" value={message} onChange={event => setMessage(event.target.value)} aria-describedby="contact-message-count" required maxLength={5000} rows={5}
                placeholder={t('messagePlaceholder')} className="bg-muted/40 dark:bg-input/30" />
              <CharacterCount id="contact-message-count" count={message.length} max={5000} />
            </div>
            <Button type="submit" disabled={pending} className="min-h-11 w-full rounded-lg bg-brand text-white hover:bg-brand-hover">
              {pending
                ? <Spinner aria-hidden data-icon="inline-start" className="motion-reduce:animate-none" />
                : <Send aria-hidden data-icon="inline-start" className="rtl:-scale-x-100" />}
              {t(pending ? 'sending' : 'send')}
            </Button>
          </fieldset>
          <p className="text-xs leading-5 text-muted-foreground">
            {t('privacyNoticeBefore')}{' '}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">{t('privacyNoticeLink')}</Link>.
          </p>
          <div aria-live="polite" aria-atomic="true">
            {status && <p role={status === 'success' ? 'status' : 'alert'}
              className={status === 'success' ? 'text-sm' : 'text-sm text-destructive'}>{t(status)}</p>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
