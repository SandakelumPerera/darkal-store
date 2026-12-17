import { Mail, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import type { SiteConfig } from '@/config/site';

type PhoneEntry = {
  readonly label: string;
  readonly href: string;
};

export function LegalContact({
  contact,
  title,
  description,
  linkLabel,
  phones,
}: {
  contact: SiteConfig['contact'];
  title: string;
  description: string;
  linkLabel: string;
  phones?: readonly PhoneEntry[];
}) {
  const configuredPhones: readonly PhoneEntry[] = (
    contact.phones?.length ? contact.phones : contact.phone ? [contact.phone] : []
  ).map((phone) => ({
    label: phone,
    href: `tel:${phone.replace(/[^+\d]/g, '').replace(/^00/, '+')}`,
  }));
  const displayPhones: readonly PhoneEntry[] =
    configuredPhones.length > 0 ? configuredPhones : (phones ?? []);
  const displayEmails = contact.emails?.length
    ? contact.emails
    : contact.email
      ? [contact.email]
      : [];

  return (
    <section className="rounded-2xl border border-brand/15 bg-brand-soft/80 p-6 sm:p-8 dark:border-border dark:bg-card">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold sm:text-xl">{title}</h2>
          <p className="max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
            {description}
          </p>
          {(displayPhones.length > 0 || displayEmails.length > 0) && (
            <address className="not-italic">
              <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm font-medium">
                {displayPhones.map((phone) => (
                  <li key={phone.href}>
                    <a
                      href={phone.href}
                      dir="ltr"
                      className="inline-flex items-center gap-1.5 text-brand-readable transition-opacity hover:opacity-80"
                    >
                      <Phone className="size-4 shrink-0" aria-hidden="true" />
                      <bdi dir="ltr">{phone.label}</bdi>
                    </a>
                  </li>
                ))}
                {displayEmails.map((email) => (
                  <li key={email}>
                    <a
                      href={`mailto:${email}`}
                      dir="ltr"
                      className="inline-flex items-center gap-1.5 break-all text-brand-readable transition-opacity hover:opacity-80"
                    >
                      <Mail className="size-4 shrink-0" aria-hidden="true" />
                      <bdi dir="ltr">{email}</bdi>
                    </a>
                  </li>
                ))}
              </ul>
            </address>
          )}
        </div>

        <Button
          nativeButton={false}
          render={<Link href="/contact" />}
          className="shrink-0 rounded-full bg-brand px-6 text-white hover:bg-brand-hover"
        >
          {linkLabel}
        </Button>
      </div>
    </section>
  );
}
