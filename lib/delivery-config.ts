import 'server-only';
import type { PublicDeliverySettings, DeliverySettingsValues } from '@/data/delivery';
import { cachedPublicDeliveryData } from '@/lib/cached-storefront-data';

export function publicDeliverySettings(settings: DeliverySettingsValues): PublicDeliverySettings {
  return {
    freeDeliveryEnabled: settings.freeDeliveryEnabled,
    freeDeliveryThresholdFils: settings.freeDeliveryEnabled ? settings.freeDeliveryThresholdFils : null,
    pickupEnabled: settings.pickupEnabled,
    pickupLocation: settings.pickupEnabled ? settings.pickupLocation : null,
  };
}

export async function getPublicDeliveryConfig() {
  const { cities, settings } = await cachedPublicDeliveryData();
  return { cities, ...publicDeliverySettings(settings) };
}
