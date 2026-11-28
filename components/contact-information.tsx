import { Clock3, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import type { ContactDetails } from '@/data/contact';

export async function ContactInformation({ locale, details }: { locale: string; details: ContactDetails }) {
  const t = await getTranslations({ locale, namespace: 'Contact' });
  const { phone, email } = details;
  const whatsapp = details.whatsapp.replace(/\D/g, '');
  const address = details.address[locale === 'ar' ? 'ar' : 'en'];
  const hours = details.hours[locale === 'ar' ? 'ar' : 'en'];
  const rows = [
    { label: t('phoneLabel'), icon: Phone, value: phone, href: phone ? `tel:${phone.replace(/[^+\d]/g, '')}` : undefined, ltr: true },
    { label: t('whatsapp'), icon: MessageCircle, value: whatsapp ? `+${whatsapp}` : undefined, href: whatsapp ? `https://wa.me/${whatsapp}` : undefined, ltr: true },
    { label: t('email'), icon: Mail, value: email, href: email ? `mailto:${email}` : undefined, ltr: true },
    { label: t('headOffice'), icon: MapPin, value: address ?? t('defaultAddress') },
    { label: t('workingHours'), icon: Clock3, value: hours ?? t('hoursOnRequest') },
  ];

  return (
    <Card className="h-full rounded-2xl shadow-sm">
      <CardHeader className="gap-2">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('informationTitle')}</h2>
        <CardDescription className="leading-relaxed">{t('informationDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="space-y-6">
          {rows.map(({ label, icon: Icon, value, href, ltr }) => (
            <div key={label} className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 pt-0.5">
                <dt className="font-medium">{label}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {href ? <a href={href} dir={ltr ? 'ltr' : undefined}
                    className="inline-block break-all rounded-sm underline-offset-4 hover:text-brand-readable hover:underline focus-visible:outline-2 focus-visible:outline-ring">{value}</a>
                    : <span>{value ?? t('detailsOnRequest')}</span>}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
