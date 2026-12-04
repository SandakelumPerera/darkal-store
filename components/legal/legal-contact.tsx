import { Link } from '@/utils/i18n/routing';
import type { SiteConfig } from '@/config/site';

export function LegalContact({ contact, title, description, linkLabel }: {
  contact: SiteConfig['contact']; title: string; description: string; linkLabel: string;
}) {
  return (
    <section className="space-y-3 border-t pt-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="leading-7 text-muted-foreground">{description}</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {contact.email && <a href={`mailto:${contact.email}`} className="break-all text-brand-readable underline underline-offset-4">{contact.email}</a>}
        {contact.phone && <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`} className="text-brand-readable underline underline-offset-4"><bdi>{contact.phone}</bdi></a>}
        <Link href="/contact" className="text-brand-readable underline underline-offset-4">{linkLabel}</Link>
      </div>
    </section>
  );
}
