import 'server-only';
import { z } from 'zod';

const optional = (value: string | undefined) => value?.trim() ?? '';
const email = z.email();
const httpUrl = z.url().refine((value) => /^https?:\/\//i.test(value));

function configuredEmail(key: string, value: string | undefined) {
  const result = optional(value);
  if (result && !email.safeParse(result).success)
    throw new Error(`${key} must be a valid email address.`);
  return result;
}

function configuredUrl(key: string, value: string | undefined) {
  const result = optional(value);
  if (result && !httpUrl.safeParse(result).success)
    throw new Error(`${key} must be an HTTP or HTTPS URL.`);
  return result;
}

export function getSiteConfig() {
  return {
    name: optional(process.env.STORE_NAME) || 'Darkal Store',
    contact: {
      email: configuredEmail(
        'STORE_CONTACT_EMAIL',
        process.env.STORE_CONTACT_EMAIL,
      ),
      phone: optional(process.env.STORE_PHONE),
      whatsapp: optional(process.env.STORE_WHATSAPP),
      address: {
        en: optional(process.env.STORE_ADDRESS_EN),
        ar: optional(process.env.STORE_ADDRESS_AR),
      },
      hours: {
        en: optional(process.env.STORE_HOURS_EN),
        ar: optional(process.env.STORE_HOURS_AR),
      },
      mapEmbedUrl: configuredUrl(
        'STORE_MAP_EMBED_URL',
        process.env.STORE_MAP_EMBED_URL,
      ),
      directionsUrl: configuredUrl(
        'STORE_MAP_DIRECTIONS_URL',
        process.env.STORE_MAP_DIRECTIONS_URL,
      ),
    },
    social: {
      instagram: configuredUrl(
        'STORE_INSTAGRAM_URL',
        process.env.STORE_INSTAGRAM_URL,
      ),
      facebook: configuredUrl(
        'STORE_FACEBOOK_URL',
        process.env.STORE_FACEBOOK_URL,
      ),
      youtube: configuredUrl(
        'STORE_YOUTUBE_URL',
        process.env.STORE_YOUTUBE_URL,
      ),
      tiktok: configuredUrl('STORE_TIKTOK_URL', process.env.STORE_TIKTOK_URL),
    },
  };
}

export type SiteConfig = ReturnType<typeof getSiteConfig>;
