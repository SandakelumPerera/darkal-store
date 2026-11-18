export function formatPrice(priceMinor: number, locale: string) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-JO', {
    style: 'currency',
    currency: 'JOD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }).format(priceMinor / 1000);
}

export function formatPriceRange(minimum: number, maximum: number, locale: string) {
  if (minimum === maximum) return formatPrice(minimum, locale);
  const numbers = new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-JO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
  const currency = locale === 'ar' ? 'د.أ.' : 'JOD';
  return `${numbers.format(minimum / 1000)}–${numbers.format(maximum / 1000)} ${currency}`;
}
