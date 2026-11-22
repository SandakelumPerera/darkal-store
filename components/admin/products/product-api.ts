import type { AdminProduct } from '@/data/admin-product';
import { adminRequest } from '../admin-api';

const productsPath = '/api/admin/products';
type ProductResult = { product?: AdminProduct };

export function listProducts() {
  return adminRequest<{ products?: AdminProduct[] }>(productsPath, { cache: 'no-store' });
}

export function saveProduct(data: FormData, id?: string) {
  return adminRequest<ProductResult>(id ? `${productsPath}/${id}` : productsPath, {
    method: id ? 'PUT' : 'POST',
    body: data,
  });
}

export function deleteProduct(id: string) {
  return adminRequest(`${productsPath}/${id}`, { method: 'DELETE' });
}

export function setProductAvailability(id: string, availability: boolean) {
  return adminRequest<ProductResult>(`${productsPath}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ availability }),
  });
}

export async function requestProductCode(categorySlug: string, productId: string | undefined, fallbackError: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ categorySlug });
  if (productId) query.set('productId', productId);
  return adminRequest<{ sku?: string }>(`${productsPath}?${query}`, { cache: 'no-store', signal }, fallbackError);
}
