import { Navigation } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { ContactDetails } from '@/data/contact';

export async function ContactMap({
  locale,
  details,
  storeName,
}: {
  locale: string;
  details: ContactDetails;
  storeName: string;
}) {
  const t = await getTranslations({ locale, namespace: 'Contact' });

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {t('mapTitle')}
          </h2>
          <CardDescription>{t('mapDescription')}</CardDescription>
        </div>
        {details.directionsUrl && <Button
          variant="outline"
          nativeButton={false}
          render={
            <a
              href={details.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
            />
          }
          className="min-h-10 shrink-0 self-start rounded-lg text-brand-readable sm:self-auto"
        >
          <Navigation className="size-4" aria-hidden="true" />
          {t('directions')}
        </Button>}
      </CardHeader>
      <CardContent>
        <iframe
          title={t('mapFrameTitle', { storeName })}
          className="aspect-[16/9] w-full rounded-xl border bg-muted md:aspect-[21/9]"
          src={details.mapEmbedUrl}
          width="600"
          height="450"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        ></iframe>
      </CardContent>
    </Card>
  );
}
