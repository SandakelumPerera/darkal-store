import type { AdminDeliveryCity, DeliveryCityValues, DeliverySettingsValues } from '@/data/delivery';
import { AdminRequestError, adminRequest } from '../admin-api';

export const deliveryPath = '/admin/delivery';
const citiesApi = '/api/admin/delivery-cities';
const settingsApi = '/api/admin/delivery-settings';

export async function listCities(signal: AbortSignal) {
  return (await adminRequest<{ cities: AdminDeliveryCity[] }>(citiesApi, { signal, cache: 'no-store' })).cities;
}
export async function getCity(id: string, signal: AbortSignal) {
  return (await adminRequest<{ city: AdminDeliveryCity }>(`${citiesApi}/${id}`, { signal, cache: 'no-store' })).city;
}
export function saveCity(values: DeliveryCityValues, id?: string) {
  return adminRequest(id ? `${citiesApi}/${id}` : citiesApi, {
    method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values),
  });
}
export function deleteCity(id: string) {
  return adminRequest(`${citiesApi}/${id}`, { method: 'DELETE' });
}
export async function getSettings(signal: AbortSignal) {
  return (await adminRequest<{ settings: DeliverySettingsValues }>(settingsApi, { signal, cache: 'no-store' })).settings;
}
export function saveSettings(values: DeliverySettingsValues) {
  return adminRequest(settingsApi, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values),
  });
}
export function deliveryRequestCode(error: unknown, fallback = 'saveFailed') {
  return error instanceof AdminRequestError && error.code ? error.code : fallback;
}
