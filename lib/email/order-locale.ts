export type OrderEmailLocale = 'en' | 'ar';

export function orderEmailLocale(headers: Headers): OrderEmailLocale {
  const explicit = headers.get('x-locale')?.trim().toLowerCase();
  if (explicit === 'en' || explicit === 'ar') return explicit;
  const languages = (headers.get('accept-language') ?? '').split(',').map((part, index) => {
    const [language, ...parameters] = part.trim().toLowerCase().split(';');
    const quality = parameters.find((value) => value.trim().startsWith('q='));
    const weight = quality ? Number(quality.trim().slice(2)) : 1;
    return { language: language.split('-')[0], weight, index };
  }).filter(({ language, weight }) => (language === 'en' || language === 'ar')
    && Number.isFinite(weight) && weight > 0 && weight <= 1)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return languages[0]?.language === 'ar' ? 'ar' : 'en';
}
