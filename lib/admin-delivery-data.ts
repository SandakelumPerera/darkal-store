import 'server-only';
import DeliveryCity from '@/models/DeliveryCity';
import DeliverySettings from '@/models/DeliverySettings';
import type { AdminDeliveryCity } from '@/data/delivery';
import { DeliveryError, deliveryCitySchema, deliverySettingsSchema, parseDelivery } from '@/lib/delivery-validation';

function serializeCity(entry: InstanceType<typeof DeliveryCity>): AdminDeliveryCity {
  return {
    _id: entry._id.toString(), identifier: entry.identifier,
    name: { en: entry.name!.en, ar: entry.name!.ar },
    feeFils: entry.feeFils, isActive: entry.isActive,
  };
}

export async function listDeliveryCities() {
  return (await DeliveryCity.find().sort({ identifier: 1 })).map(serializeCity);
}

async function findCity(id: string) {
  const city = await DeliveryCity.findById(id);
  if (!city) throw new DeliveryError('notFound', 404);
  return city;
}

export async function getDeliveryCity(id: string) {
  return serializeCity(await findCity(id));
}

export async function createDeliveryCity(input: unknown) {
  const values = parseDelivery(deliveryCitySchema, input);
  await DeliveryCity.init();
  return serializeCity(await new DeliveryCity(values).save());
}

export async function updateDeliveryCity(id: string, input: unknown) {
  const values = parseDelivery(deliveryCitySchema, input);
  const entry = await findCity(id);
  if (values.identifier !== entry.identifier) throw new DeliveryError('identifierImmutable');
  entry.set(values);
  return serializeCity(await entry.save());
}

export async function deleteDeliveryCity(id: string) {
  if (!await DeliveryCity.findByIdAndDelete(id)) throw new DeliveryError('notFound', 404);
}

export async function saveDeliverySettings(input: unknown) {
  const values = parseDelivery(deliverySettingsSchema, input);
  const entry = await DeliverySettings.findById('global') ?? new DeliverySettings({ _id: 'global' });
  entry.set(values);
  try {
    await entry.save();
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 11000) {
      throw new DeliveryError('conflict', 409);
    }
    throw error;
  }
  return values;
}
