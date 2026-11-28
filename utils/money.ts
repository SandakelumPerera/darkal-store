import { normalizeDigits } from '@/utils/digits';

export function parseJodFils(input: string) {
  input = normalizeDigits(input);
  if (!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(input)) return undefined;
  const [whole, fraction = ''] = input.split('.');
  const fils = Number(BigInt(whole || '0') * BigInt(1000) + BigInt(fraction.padEnd(3, '0')));
  return Number.isSafeInteger(fils) ? fils : undefined;
}

export function formatJodInput(fils: number) {
  const decimal = String(fils % 1000).padStart(3, '0').replace(/0+$/, '');
  return decimal ? `${Math.floor(fils / 1000)}.${decimal}` : String(fils / 1000);
}

export function formatPrice(priceMinor: number, locale: string) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-JO', {
    numberingSystem: 'latn',
    style: 'currency',
    currency: 'JOD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }).format(priceMinor / 1000);
}

export function formatPriceRange(minimum: number, maximum: number, locale: string) {
  if (minimum === maximum) return formatPrice(minimum, locale);
  const numbers = new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-JO', {
    numberingSystem: 'latn',
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
  const currency = locale === 'ar' ? 'د.أ.' : 'JOD';
  return `${numbers.format(minimum / 1000)}–${numbers.format(maximum / 1000)} ${currency}`;
}
