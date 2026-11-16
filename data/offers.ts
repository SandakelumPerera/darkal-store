import { getProducts } from './products';
import type { Offer, OfferRecord } from './types';
import { calculateOfferPrice } from '@/utils/offer-pricing';
import Product3 from '@/app/assets/product-3.webp';
import Product6 from '@/app/assets/product-6.webp';
import Product8 from '@/app/assets/product-8.webp';

const offers: OfferRecord[] = [
  {
    _id: '6913655b8edc12a47f930b01',
    type: 'single',
    active: true,
    title: { en: 'AlRayhan Black Pepper', ar: 'الريحان فلفل أسود' },
    description: {
      en: 'Rich, aromatic black pepper to bring warmth and depth to your everyday recipes. A special price on our 250 g selection.',
      ar: 'فلفل أسود غني وعطري يضفي الدفء والنكهة على وصفاتك اليومية. سعر مميز لعبوة 250 غرام.',
    },
    productImage: Product3.src,
    discountPercentage: 20,
    items: [{ productId: '691355f47acb28d09e641a03', quantity: 1 }],
  },
  {
    _id: '6913655b8edc12a47f930b02',
    type: 'bundle',
    active: true,
    title: { en: 'The Everyday Spice Bundle', ar: 'باقة بهارات كل يوم' },
    description: {
      en: 'Stock your kitchen with our signature blend, mixed peppercorns, and two packs of cumin. One discount applies to the entire bundle.',
      ar: 'جهّز مطبخك بخلطتنا المميزة والفلفل المشكل وعبوتين من الكمون. خصم واحد على الباقة كاملة.',
    },
    productImage: Product8.src,
    discountPercentage: 25,
    items: [
      { productId: '691355f47acb28d09e641a01', quantity: 1 },
      { productId: '691355f47acb28d09e641a02', quantity: 1 },
      { productId: '691355f47acb28d09e641a04', quantity: 2 },
    ],
  },
  {
    _id: '6913655b8edc12a47f930b03',
    type: 'single',
    active: true,
    title: { en: 'AlRayhan Cardamom and Cloves', ar: 'الريحان هيل وقرنفل' },
    description: {
      en: 'Discover fragrant cardamom and cloves for your favorite drinks, desserts, and family recipes. Carefully selected for exceptional flavor.',
      ar: 'اكتشف الهيل والقرنفل العطري لمشروباتك وحلوياتك ووصفات العائلة. مختار بعناية لنكهة استثنائية.',
    },
    productImage: Product6.src,
    discountPercentage: 30,
    items: [{ productId: '691355f47acb28d09e641a06', quantity: 1 }],
  },
];

export async function getOffers(): Promise<Offer[]> {
  const products = new Map(
    (await getProducts()).map((product) => [product._id, product]),
  );
  return offers
    .filter((offer) => offer.active)
    .map((offer) => {
      const items = offer.items.map(({ productId, quantity }) => {
        const product = products.get(productId);
        if (!product)
          throw new Error(`Offer references unknown product: ${productId}`);
        return { product, quantity };
      });
      calculateOfferPrice(items, offer.discountPercentage);
      return { ...offer, items };
    });
}

export async function getOfferById(id: string): Promise<Offer | undefined> {
  if (!/^[a-f\d]{24}$/i.test(id)) return undefined;
  return (await getOffers()).find((offer) => offer._id === id);
}
