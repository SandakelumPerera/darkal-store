import type { AdminProduct } from '@/data/admin-product';

export async function adminRequest(url: string, options: RequestInit, fallbackError = 'Something went wrong.') {
  const response = await fetch(url, options);
  const body: {
    error?: string;
    sku?: string;
    products?: AdminProduct[];
    product?: AdminProduct;
    imageUrls?: string[];
  } = await response.json();
  if (!response.ok) throw new Error(body.error ?? fallbackError);
  return body;
}
