import 'server-only';

export type ContactDetails = {
  phone: string;
  whatsapp: string;
  email: string;
  address: { en: string; ar: string };
  hours: { en: string; ar: string };
  mapEmbedUrl: string;
  directionsUrl: string;
};

// Backend placeholder data. Replace this loader with persisted store settings
// when the contact-details admin interface is added.
export async function getContactDetails(): Promise<ContactDetails> {
  return {
    phone: '+962 6 000 0000',
    whatsapp: '+962 79 000 0000',
    email: 'hello@example.com',
    address: {
      en: '12 Sample Street, Amman, Jordan',
      ar: '١٢ شارع تجريبي، عمّان، الأردن',
    },
    hours: {
      en: 'Sun–Thu: 9:00 AM–6:00 PM · Sat: 10:00 AM–4:00 PM',
      ar: 'الأحد–الخميس: ٩ صباحاً–٦ مساءً · السبت: ١٠ صباحاً–٤ مساءً',
    },
    mapEmbedUrl: process.env.NEXT_PUBLIC_STORE_MAP_EMBED_URL?.trim()
      || 'https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d15837.939446718196!2d80.68877181481938!3d7.069644439750956!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2slk!4v1795907243268!5m2!1sen!2slk',
    directionsUrl: process.env.NEXT_PUBLIC_STORE_MAP_DIRECTIONS_URL?.trim()
      || 'https://www.google.com/maps/dir/?api=1&destination=7.069644439750956,80.68877181481938',
  };
}
