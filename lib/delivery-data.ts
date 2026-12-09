import 'server-only';
import connectDB from '@/lib/mongodb';
import DeliveryCity from '@/models/DeliveryCity';
import DeliverySettings from '@/models/DeliverySettings';
import { defaultDeliverySettings, type DeliverySettingsValues, type PublicDeliveryCity } from '@/data/delivery';
import { deliverySettingsSchema, parseDelivery } from '@/lib/delivery-validation';

export async function getDeliverySettings(): Promise<DeliverySettingsValues> {
  const settings = await DeliverySettings.findById('global');
  return settings ? parseDelivery(deliverySettingsSchema, {
    freeDeliveryEnabled: settings.freeDeliveryEnabled,
    freeDeliveryThresholdFils: settings.freeDeliveryThresholdFils,
    pickupEnabled: settings.pickupEnabled,
    pickupLocation: {
      name: { en: settings.pickupLocation?.name?.en ?? '', ar: settings.pickupLocation?.name?.ar ?? '' },
      address: { en: settings.pickupLocation?.address?.en ?? '', ar: settings.pickupLocation?.address?.ar ?? '' },
      instructions: { en: settings.pickupLocation?.instructions?.en ?? '', ar: settings.pickupLocation?.instructions?.ar ?? '' },
    },
  }) : defaultDeliverySettings();
}

export async function loadDeliveryData(cityIdentifier?: string) {
  await connectDB();
  const [settings, city] = await Promise.all([
    getDeliverySettings(),
    cityIdentifier ? DeliveryCity.findOne({ _id: cityIdentifier, isActive: true }) : null,
  ]);
  return {
    settings,
    city: city ? {
      identifier: city._id.toString(), feeFils: city.feeFils,
      name: { en: city.name!.en, ar: city.name!.ar },
    } : null,
  };
}

export async function loadPublicDeliveryData() {
  await connectDB();
  const [entries, settings] = await Promise.all([
    DeliveryCity.find({ isActive: true }).select('name feeFils').sort({ 'name.en': 1, _id: 1 }),
    getDeliverySettings(),
  ]);
  const cities: PublicDeliveryCity[] = entries.map((city) => ({
    identifier: city._id.toString(), name: { en: city.name!.en, ar: city.name!.ar }, feeFils: city.feeFils,
  }));
  return { cities, settings };
}
