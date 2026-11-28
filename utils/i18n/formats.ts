import type { Formats } from 'next-intl';

// Shared named formats for next-intl's ICU messages and useFormatter/getFormatter.
// Keep the routing locale as `ar` so translations, locale checks and RTL are unchanged.
export const formats = {
  number: {
    decimal: { numberingSystem: 'latn' },
    currency: { numberingSystem: 'latn', style: 'currency', currency: 'JOD', minimumFractionDigits: 2, maximumFractionDigits: 3 },
    percent: { numberingSystem: 'latn', style: 'percent' },
  },
  dateTime: {
    short: { numberingSystem: 'latn', dateStyle: 'short' },
    medium: { numberingSystem: 'latn', dateStyle: 'medium', timeStyle: 'short' },
    long: { numberingSystem: 'latn', dateStyle: 'long', timeStyle: 'short' },
    time: { numberingSystem: 'latn', timeStyle: 'short' },
  },
} satisfies Formats;
