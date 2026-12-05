import { categories } from '@/data/legacy-categories';

const categoryCodes: Record<keyof typeof categories, string> = {
  herbs: 'HRB',
  spices: 'SPC',
  'essential-oil': 'OIL',
  'natural-products': 'NAT',
  legumes: 'LEG',
  'dried-products': 'DRY',
  'traditional-products': 'TRD',
  'raw-materials': 'RAW',
  'food-flavors': 'FLV',
  'colors-and-dyes': 'DYE',
  'food-colors': 'CLR',
  'nutritional-seeds': 'NTS',
  'agriculture-seeds': 'AGS',
  'al-attar-products': 'ATR',
  'hemani-oils': 'HEM',
  thyme: 'THY',
  tea: 'TEA',
  soap: 'SOP',
  incenses: 'INC',
  'bath-sponge': 'BTH',
  wax: 'WAX',
  'skin-care': 'SKN',
  'body-care': 'BDY',
  'perfume-and-scents': 'PRF',
  containers: 'CON',
};

export const adminCategories = Object.entries(categories).map(
  ([slug, category]) => ({
    slug,
    code: categoryCodes[slug as keyof typeof categories],
    name: category.name,
  }),
);

export function getAdminCategory(slug: string) {
  return adminCategories.find((category) => category.slug === slug);
}
