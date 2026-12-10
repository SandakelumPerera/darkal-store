import 'server-only';
import type { PublicDeliverySettings, DeliverySettingsValues } from '@/data/delivery';
import { loadPublicDeliveryData } from '@/lib/delivery-data';

export function publicDeliverySettings(settings: DeliverySettingsValues): PublicDeliverySettings {
  return {
    freeDeliveryEnabled: settings.freeDeliveryEnabled,
    freeDeliveryThresholdFils: settings.freeDeliveryEnabled ? settings.freeDeliveryThresholdFils : null,
    pickupEnabled: settings.pickupEnabled,
    pickupLocation: settings.pickupEnabled ? settings.pickupLocation : null,
  };
}

export async function getPublicDeliveryConfig() {
  const { cities, settings } = await loadPublicDeliveryData();
  return { cities, ...publicDeliverySettings(settings) };
}
