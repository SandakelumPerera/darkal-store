import 'server-only';
import { z } from 'zod';

const optional = (value: string | undefined) => value?.trim() ?? '';
const optionalList = (value: string | undefined) => {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const part of (value ?? '').split(',')) {
    const trimmed = part.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    items.push(trimmed);
  }
  return items;
};
const email = z.email();
const httpUrl = z.url().refine((value) => /^https?:\/\//i.test(value));

function configuredEmails(key: string, value: string | undefined) {
  const seen = new Set<string>();
  const results: string[] = [];
  for (const entry of optionalList(value)) {
    if (!email.safeParse(entry).success)
      throw new Error(`${key} must be a valid email address.`);
    const normalized = entry.toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    results.push(entry);
  }
  return results;
}

function configuredUrl(key: string, value: string | undefined) {
  const result = optional(value);
  if (result && !httpUrl.safeParse(result).success)
    throw new Error(`${key} must be an HTTP or HTTPS URL.`);
  return result;
}

export function getSiteConfig() {
  const emails = configuredEmails(
    'STORE_CONTACT_EMAIL',
    process.env.STORE_CONTACT_EMAIL,
  );
  const phones = optionalList(process.env.STORE_PHONE);

  return {
    name: optional(process.env.STORE_NAME) || 'Darkal Store',
    contact: {
      email: emails[0] ?? '',
      emails,
      phone: phones[0] ?? '',
      phones,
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
