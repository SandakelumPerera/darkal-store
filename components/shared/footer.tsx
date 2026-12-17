import { useTranslations } from 'next-intl';
import { Mail, Phone } from 'lucide-react';
import { Link } from '@/utils/i18n/routing';
import type { SiteConfig } from '@/config/site';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

import Logo from '../../public/logo-01-low-web.png';
import Image from 'next/image';

type FooterProps = {
  storeName: string;
  contact: SiteConfig['contact'];
  social: SiteConfig['social'];
};

function InstagramIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="size-[18px]"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-[18px]"
      aria-hidden="true"
    >
      <path d="M13.9 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.5 1.6-1.5h1.7V3.1A23 23 0 0 0 14.7 3c-2.5 0-4.1 1.5-4.1 4.2v2.4H8v3.2h2.6V21h3.3Z" />
    </svg>
  );
}

function YouTubeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="size-[18px]"
      aria-hidden="true"
    >
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="m10 9 5 3-5 3V9Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-[18px]"
      aria-hidden="true"
    >
      <path d="M16.7 2h-3.1v13.4a3.4 3.4 0 1 1-3.4-3.4c.3 0 .6 0 .9.1V8.9a6.7 6.7 0 1 0 5.6 6.5V8.1a7.7 7.7 0 0 0 4.5 1.4V6.4A4.6 4.6 0 0 1 16.7 2Z" />
    </svg>
  );
}

export function Footer({ storeName, contact, social }: FooterProps) {
  const t = useTranslations('Footer');
  const emails = contact.emails?.length ? contact.emails : contact.email ? [contact.email] : [];
  const phones = contact.phones?.length ? contact.phones : contact.phone ? [contact.phone] : [];
  const socialLinks = [
    { label: t('instagram'), url: social.instagram, icon: InstagramIcon },
    { label: t('facebook'), url: social.facebook, icon: FacebookIcon },
    { label: t('youtube'), url: social.youtube, icon: YouTubeIcon },
    { label: t('tiktok'), url: social.tiktok, icon: TikTokIcon },
  ];

  return (
    <footer className="border-t bg-background">
      <div className="mx-auto max-w-7xl px-6 py-12 sm:py-14">
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-3 lg:col-span-2">
            <Link href="/" aria-label={storeName} className="inline-block">
              <Image src={Logo} alt={storeName} width={150} height={75} className="h-auto w-[150px]" />
            </Link>
            <p className="max-w-xs text-sm leading-6 text-muted-foreground">{t('tagline')}</p>
          </div>

          <nav aria-label={t('shopGroup')} className="space-y-3">
            <h2 className="text-sm font-semibold">{t('shopGroup')}</h2>
            <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground">
                {t('home')}
              </Link>
              <Link href="/products" className="hover:text-foreground">
                {t('shop')}
              </Link>
              <Link href="/offers" className="hover:text-foreground">
                {t('offers')}
              </Link>
            </div>
          </nav>

          <nav aria-label={t('helpGroup')} className="space-y-3">
            <h2 className="text-sm font-semibold">{t('helpGroup')}</h2>
            <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
              <Link href="/about" className="hover:text-foreground">
                {t('about')}
              </Link>
              <Link href="/contact" className="hover:text-foreground">
                {t('contact')}
              </Link>
            </div>
          </nav>

          <nav aria-label={t('legalGroup')} className="space-y-3">
            <h2 className="text-sm font-semibold">{t('legalGroup')}</h2>
            <div className="flex flex-col items-start gap-2 text-sm text-muted-foreground">
              <Link href="/terms" className="hover:text-foreground">
                {t('terms')}
              </Link>
              <Link href="/privacy" className="hover:text-foreground">
                {t('privacy')}
              </Link>
            </div>
          </nav>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold">{t('contactGroup')}</h2>
            <address className="flex flex-col items-start gap-[8px] text-sm not-italic text-muted-foreground">
              {emails.length > 0 && (
                <div className="flex items-start gap-2">
                  <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <ul className="flex flex-col items-start gap-[5px]">
                    {emails.map((email) => (
                      <li key={email}>
                        <a
                          href={`mailto:${email}`}
                          dir="ltr"
                          className="inline-block break-all hover:text-foreground"
                        >
                          <bdi dir="ltr">{email}</bdi>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {phones.length > 0 && (
                <div className="flex items-start gap-2">
                  <Phone className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <ul className="flex flex-col items-start gap-[5px]">
                    {phones.map((phone) => (
                      <li key={phone}>
                        <a
                          href={`tel:${phone.replace(/[^+\d]/g, '').replace(/^00/, '+')}`}
                          dir="ltr"
                          className="inline-block hover:text-foreground"
                        >
                          <bdi dir="ltr">{phone}</bdi>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </address>
            {socialLinks.some(({ url }) => url) && <TooltipProvider>
              <div className="flex flex-wrap items-center gap-[5px] pt-2" aria-label={t('socialGroup')}>
                {socialLinks.filter(({ url }) => url).map(({ label, url, icon: Icon }) =>
                  <Tooltip key={label}>
                    <TooltipTrigger render={<Link href={url} target="_blank" rel="noopener noreferrer"
                      aria-label={label} className="rounded-full border p-[9px] text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" />}>
                      <Icon />
                    </TooltipTrigger>
                    <TooltipContent>{label}</TooltipContent>
                  </Tooltip>)}
              </div>
            </TooltipProvider>}
          </div>
        </div>

        <div className="mt-10 border-t pt-6 text-xs text-muted-foreground text-center">
          © {new Date().getFullYear()} {storeName}. {t('copyright')}
        </div>
      </div>
    </footer>
  );
}
