import type { Product } from './types';
import Product1 from '@/app/assets/product-1.webp';
import Product2 from '@/app/assets/product-2.webp';
import Product3 from '@/app/assets/product-3.webp';
import Product4 from '@/app/assets/product-4.webp';
import Product5 from '@/app/assets/product-5.webp';
import Product6 from '@/app/assets/product-6.webp';
import Product7 from '@/app/assets/product-7.webp';
import Product8 from '@/app/assets/product-8.webp';
import Product9 from '@/app/assets/product-9.webp';

// Replace these repository functions with DB queries when a backend is available.
const products: Product[] = [
  {
    _id: '691355f47acb28d09e641a01',
    name: {
      en: 'AlRayhan Signature Spice Blend',
      ar: 'خلطة بهارات الريحان المميزة',
    },
    image: Product1.src,
    priceMinor: 3000,
    currency: 'JOD',
    unit: { en: '250 g', ar: '250 غ' },
    featured: true,
  },
  {
    _id: '691355f47acb28d09e641a02',
    name: { en: 'AlRayhan Mixed Peppercorns', ar: 'الريحان فلفل حب مشكل' },
    image: Product2.src,
    priceMinor: 2000,
    currency: 'JOD',
    unit: { en: '100 g', ar: '100 غ' },
    featured: true,
  },
  {
    _id: '691355f47acb28d09e641a03',
    name: { en: 'AlRayhan Black Pepper', ar: 'الريحان فلفل أسود' },
    image: Product3.src,
    priceMinor: 2500,
    currency: 'JOD',
    unit: { en: '250 g', ar: '250 غ' },
    featured: true,
  },
  {
    _id: '691355f47acb28d09e641a04',
    name: { en: 'AlRayhan Ground Cumin', ar: 'الريحان كمون مطحون' },
    image: Product4.src,
    priceMinor: 1200,
    currency: 'JOD',
    unit: { en: '100 g', ar: '100 غ' },
    featured: true,
  },
  {
    _id: '691355f47acb28d09e641a05',
    name: {
      en: 'AlRayhan Whole Spice Collection',
      ar: 'الريحان تشكيلة بهارات كاملة',
    },
    image: Product5.src,
    priceMinor: 2750,
    currency: 'JOD',
    unit: { en: '250 g', ar: '250 غ' },
    featured: true,
  },
  {
    _id: '691355f47acb28d09e641a06',
    name: { en: 'AlRayhan Cardamom and Cloves', ar: 'الريحان هيل وقرنفل' },
    image: Product6.src,
    priceMinor: 5000,
    currency: 'JOD',
    unit: { en: '250 g', ar: '250 غ' },
    featured: true,
  },
  {
    _id: '691355f47acb28d09e641a07',
    name: { en: 'AlRayhan Cooking Spices', ar: 'الريحان بهارات الطبخ' },
    image: Product7.src,
    priceMinor: 3000,
    currency: 'JOD',
    unit: { en: '250 g', ar: '250 غ' },
    featured: true,
  },
  {
    _id: '691355f47acb28d09e641a08',
    name: {
      en: 'AlRayhan Premium Spice Selection',
      ar: 'الريحان تشكيلة بهارات فاخرة',
    },
    image: Product8.src,
    priceMinor: 12500,
    currency: 'JOD',
    featured: true,
  },
  {
    _id: '691355f47acb28d09e641a09',
    name: { en: 'AlRayhan Herbal Selection', ar: 'الريحان تشكيلة الأعشاب' },
    image: Product9.src,
    priceMinor: 4000,
    currency: 'JOD',
  },
];

export async function getProducts({ featuredOnly = false } = {}): Promise<
  Product[]
> {
  return products.filter(
    (product) => !featuredOnly || product.featured === true,
  );
}

export async function getProductById(id: string): Promise<Product | undefined> {
  if (!/^[a-f\d]{24}$/i.test(id)) return undefined;
  return products.find((product) => product._id === id);
}
