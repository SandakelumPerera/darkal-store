import 'server-only';
import { getSiteConfig, type SiteConfig } from '@/config/site';

export type ContactDetails = SiteConfig['contact'];

export async function getContactDetails(): Promise<ContactDetails> {
  return getSiteConfig().contact;
}
