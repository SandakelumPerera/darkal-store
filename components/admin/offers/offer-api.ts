import type { AdminBundleOffer, BundleOfferValues } from '@/data/bundle-offer';
import type { AdminProduct } from '@/data/admin-product';
import { AdminRequestError, adminRequest } from '../admin-api';

export const offersPath = '/admin/offers';
const apiPath = '/api/admin/offers';
type OfferResponse = { offer: AdminBundleOffer };

export async function loadOffers(signal: AbortSignal) {
  const { offers } = await adminRequest<{ offers: AdminBundleOffer[] }>(apiPath, { cache: 'no-store', signal });
  return offers;
}

export async function loadOfferEditor(signal: AbortSignal, id?: string) {
  const [catalog, existing] = await Promise.all([
    adminRequest<{ products: AdminProduct[] }>('/api/admin/products', { cache: 'no-store', signal }),
    id ? adminRequest<OfferResponse>(`${apiPath}/${id}`, { cache: 'no-store', signal }) : undefined,
  ]);
  return { products: catalog.products, offer: existing?.offer };
}

export function saveOffer(values: BundleOfferValues, image?: File, id?: string) {
  const body = new FormData();
  body.set('offer', JSON.stringify(values));
  if (image) body.set('image', image);
  return adminRequest<OfferResponse>(id ? `${apiPath}/${id}` : apiPath, { method: id ? 'PUT' : 'POST', body });
}

export function deleteOffer(id: string) {
  return adminRequest(`${apiPath}/${id}`, { method: 'DELETE' });
}

export function offerRequestCode(error: unknown, fallback: string) {
  return error instanceof AdminRequestError && error.code ? error.code : fallback;
}
