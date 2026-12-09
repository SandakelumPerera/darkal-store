import type { AdminProduct } from '@/data/admin-product';
import { adminRequest } from '@/components/admin/admin-api';
import type { AdminPage } from '@/data/admin-page';
import { prepareCatalogUpload } from '../prepare-catalog-upload';

const productsPath = '/api/admin/products';
type ProductResult = { product?: AdminProduct };

// Catalog consumers (editors and bundle selectors) explicitly read all bounded pages.
export async function listProducts(signal?: AbortSignal) {
  const products: AdminProduct[] = [];
  let page = 1;
  for (;;) {
    const result = await adminRequest<AdminPage<AdminProduct>>(`${productsPath}?page=${page}&pageSize=50`, { cache: 'no-store', signal });
    products.push(...result.items);
    if (page >= result.pageCount) return { products };
    page++;
  }
}

export async function saveProduct(data: FormData, id?: string, createKey?: string) {
  await prepareCatalogUpload(data, 'image');
  return adminRequest<ProductResult>(id ? `${productsPath}/${id}` : productsPath, {
    method: id ? 'PUT' : 'POST',
    headers: createKey ? { 'Idempotency-Key': createKey } : undefined,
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
