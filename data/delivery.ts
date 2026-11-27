export type BilingualText = { en: string; ar: string };
export type DeliverySelection = { method: 'DELIVERY'; cityIdentifier: string } | { method: 'PICKUP' };

export type DeliveryCityValues = {
  identifier: string;
  name: BilingualText;
  feeFils: number;
  isActive: boolean;
};

export type AdminDeliveryCity = DeliveryCityValues & { _id: string };
export type PublicDeliveryCity = Pick<DeliveryCityValues, 'identifier' | 'name' | 'feeFils'>;
export type PublicDeliveryConfig = PublicDeliverySettings & { cities: PublicDeliveryCity[] };

export type DeliverySettingsValues = {
  freeDeliveryEnabled: boolean;
  freeDeliveryThresholdFils: number;
  pickupEnabled: boolean;
  pickupLocation: {
    name: BilingualText;
    address: BilingualText;
    instructions: BilingualText;
  };
};

export type PublicDeliverySettings = {
  freeDeliveryEnabled: boolean;
  freeDeliveryThresholdFils: number | null;
  pickupEnabled: boolean;
  pickupLocation: DeliverySettingsValues['pickupLocation'] | null;
};

export function defaultDeliverySettings(): DeliverySettingsValues {
  return {
    freeDeliveryEnabled: false,
    freeDeliveryThresholdFils: 0,
    pickupEnabled: false,
    pickupLocation: {
      name: { en: '', ar: '' },
      address: { en: '', ar: '' },
      instructions: { en: '', ar: '' },
    },
  };
}
