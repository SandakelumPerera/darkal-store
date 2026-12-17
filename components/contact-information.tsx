import { Clock3, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import type { ContactDetails } from '@/data/contact';

export async function ContactInformation({ locale, details }: { locale: string; details: ContactDetails }) {
  const t = await getTranslations({ locale, namespace: 'Contact' });
  const phones = details.phones?.length ? details.phones : details.phone ? [details.phone] : [];
  const emails = details.emails?.length ? details.emails : details.email ? [details.email] : [];
  const whatsapp = details.whatsapp.replace(/\D/g, '');
  const address = details.address[locale === 'ar' ? 'ar' : 'en'];
  const hours = details.hours[locale === 'ar' ? 'ar' : 'en'];
  const rows = [
    {
      label: t('phoneLabel'),
      icon: Phone,
      links: phones.map((phone) => ({
        value: phone,
        href: `tel:${phone.replace(/[^+\d]/g, '').replace(/^00/, '+')}`,
      })),
    },
    {
      label: t('whatsapp'),
      icon: MessageCircle,
      links: whatsapp ? [{ value: `+${whatsapp}`, href: `https://wa.me/${whatsapp}` }] : [],
    },
    {
      label: t('email'),
      icon: Mail,
      links: emails.map((email) => ({
        value: email,
        href: `mailto:${email}`,
      })),
    },
    { label: t('headOffice'), icon: MapPin, value: address },
    { label: t('workingHours'), icon: Clock3, value: hours || t('hoursOnRequest') },
  ];

  return (
    <Card className="h-full rounded-2xl shadow-sm">
      <CardHeader className="gap-2">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('informationTitle')}</h2>
        <CardDescription className="leading-relaxed">{t('informationDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <address className="not-italic">
          <dl className="space-y-6">
            {rows.map(({ label, icon: Icon, value, links }) => (
              <div key={label} className="flex items-start gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-0.5">
                  <dt className="font-medium">{label}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {links ? (
                      links.length > 0 ? (
                        <ul className="space-y-1">
                          {links.map((item) => (
                            <li key={item.href}>
                              <a
                                href={item.href}
                                dir="ltr"
                                className="inline-block break-all rounded-sm underline-offset-4 hover:text-brand-readable hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                              >
                                <bdi dir="ltr">{item.value}</bdi>
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span>{t('detailsOnRequest')}</span>
                      )
                    ) : (
                      <span>{value || t('detailsOnRequest')}</span>
                    )}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </address>
      </CardContent>
    </Card>
  );
}
