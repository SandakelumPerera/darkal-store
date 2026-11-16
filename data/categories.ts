import Product1 from '@/app/assets/product-1.webp';
import Product2 from '@/app/assets/product-2.webp';
import Product3 from '@/app/assets/product-3.webp';
import Product4 from '@/app/assets/product-4.webp';
import Product5 from '@/app/assets/product-5.webp';
import Product6 from '@/app/assets/product-6.webp';
import Product7 from '@/app/assets/product-7.webp';
import Product8 from '@/app/assets/product-8.webp';
import Product9 from '@/app/assets/product-9.webp';

export type Category = {
  name: { en: string; ar: string };
  image: string;
};

// Temporary category images; replace with category photography when available.
// Object keys are the stable values used by the products page's category query.
export const categories = {
  herbs: { name: { en: 'Herbs', ar: 'أعشاب' }, image: Product9.src },
  spices: { name: { en: 'Spices', ar: 'بهارات' }, image: Product1.src },
  'essential-oil': {
    name: { en: 'Essential Oil', ar: 'الزيوت الطيارة والعطرية' },
    image: Product2.src,
  },
  'natural-products': {
    name: { en: 'Natural Products', ar: 'المنتجات الطبيعية' },
    image: Product9.src,
  },
  legumes: { name: { en: 'Legumes', ar: 'البقوليات' }, image: Product3.src },
  'dried-products': {
    name: {
      en: 'Dried Products – Fruits and Others',
      ar: 'الفواكه والمنتجات المجففة',
    },
    image: Product5.src,
  },
  'traditional-products': {
    name: { en: 'Traditional Products', ar: 'المنتجات التقليدية' },
    image: Product7.src,
  },
  'raw-materials': {
    name: { en: 'Raw Materials', ar: 'المواد الأولية' },
    image: Product4.src,
  },
  'food-flavors': {
    name: { en: 'Food Flavors', ar: 'النكهات الغذائية' },
    image: Product6.src,
  },
  'colors-and-dyes': {
    name: { en: 'Colors and Dyes', ar: 'الألوان والصبغات' },
    image: Product8.src,
  },
  'food-colors': {
    name: { en: 'Food Colors', ar: 'الألوان الغذائية' },
    image: Product4.src,
  },
  'nutritional-seeds': {
    name: { en: 'Nutritional Seeds', ar: 'البذور الصحية' },
    image: Product3.src,
  },
  'agriculture-seeds': {
    name: { en: 'Agriculture Seeds', ar: 'البذور الزراعية' },
    image: Product5.src,
  },
  'al-attar-products': {
    name: { en: 'Al Attar Products', ar: 'منتجات العطار' },
    image: Product1.src,
  },
  'hemani-oils': {
    name: { en: 'Hemani Oils', ar: 'زيوت هيماني' },
    image: Product2.src,
  },
  thyme: { name: { en: 'Thyme', ar: 'زعتر' }, image: Product9.src },
  tea: { name: { en: 'Tea', ar: 'الشاي' }, image: Product9.src },
  soap: { name: { en: 'Soap', ar: 'الصابون' }, image: Product7.src },
  incenses: { name: { en: 'Incenses', ar: 'البخور' }, image: Product6.src },
  'bath-sponge': {
    name: { en: 'Bath Sponge', ar: 'ليف الاستحمام' },
    image: Product5.src,
  },
  wax: { name: { en: 'Wax', ar: 'الشمع' }, image: Product8.src },
  'skin-care': {
    name: { en: 'Skin Care Products', ar: 'منتجات العناية بالبشرة' },
    image: Product7.src,
  },
  'body-care': {
    name: { en: 'Body Care Products', ar: 'منتجات العناية بالجسم' },
    image: Product2.src,
  },
  'perfume-and-scents': {
    name: { en: 'Perfume and Scents Products', ar: 'العطور والروائح الجاهزة' },
    image: Product6.src,
  },
  containers: {
    name: {
      en: 'Glass and Plastic Containers',
      ar: 'العبوات الزجاجية والبلاستيكية',
    },
    image: Product8.src,
  },
} satisfies Record<string, Category>;

export type CategorySlug = keyof typeof categories;
