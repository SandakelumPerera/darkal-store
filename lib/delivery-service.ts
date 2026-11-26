import 'server-only';
import { loadDeliveryData } from '@/lib/delivery-data';
import { DeliveryError, deliverySelectionSchema, parseDelivery, validDeliveryFils } from '@/lib/delivery-validation';

// The subtotal must come from the authoritative server quotation after all merchandise discounts.
// This service is not a browser endpoint and never accepts a submitted delivery fee.
export async function resolveDelivery(selection: unknown, discountedMerchandiseSubtotalFils: number) {
  const values = parseDelivery(deliverySelectionSchema, selection);
  if (!validDeliveryFils(discountedMerchandiseSubtotalFils)) throw new DeliveryError('amountInvalid');
  const { settings, city } = await loadDeliveryData(values.method === 'DELIVERY' ? values.cityIdentifier : undefined);
  if (values.method === 'PICKUP') {
    if (!settings.pickupEnabled) throw new DeliveryError('pickupDisabled');
    return { method: values.method, feeFils: 0, freeDeliveryApplied: false, pickupLocation: settings.pickupLocation };
  }
  if (!city) throw new DeliveryError('cityUnavailable');
  if (!validDeliveryFils(city.feeFils)) throw new DeliveryError('amountInvalid');
  const freeDeliveryApplied = settings.freeDeliveryEnabled
    && discountedMerchandiseSubtotalFils >= settings.freeDeliveryThresholdFils;
  return {
    method: values.method, cityIdentifier: city.identifier,
    city: { identifier: city.identifier, name: city.name },
    feeFils: freeDeliveryApplied ? 0 : city.feeFils, freeDeliveryApplied,
  };
}
