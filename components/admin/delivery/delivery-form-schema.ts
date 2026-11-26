import { z } from 'zod';
import { deliveryCitySchema, deliverySettingsSchema } from '@/lib/delivery-validation';
import { parseJodFils, formatJodInput } from '@/utils/money';
import { defaultDeliverySettings, type AdminDeliveryCity } from '@/data/delivery';

const jodAmount = z.string().transform((input, ctx) => {
  const fils = parseJodFils(input);
  if (fils === undefined) {
    ctx.addIssue({ code: 'custom', message: 'amountInvalid' });
    return z.NEVER;
  }
  return fils;
});

export const cityFormSchema = deliveryCitySchema.extend({ feeFils: jodAmount });
export const settingsFormSchema = z.object({
  ...deliverySettingsSchema.shape, freeDeliveryThresholdFils: jodAmount,
}).transform((values, ctx) => {
  const parsed = deliverySettingsSchema.safeParse(values);
  if (parsed.success) return parsed.data;
  parsed.error.issues.forEach((issue) => ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message }));
  return z.NEVER;
});

export function cityDefaults(entry?: AdminDeliveryCity): z.input<typeof cityFormSchema> {
  return {
    identifier: entry?.identifier ?? '',
    name: entry?.name ?? { en: '', ar: '' },
    feeFils: entry ? formatJodInput(entry.feeFils) : '',
    isActive: entry?.isActive ?? true,
  };
}
export function settingsDefaults(entry = defaultDeliverySettings()): z.input<typeof settingsFormSchema> {
  return { ...entry, freeDeliveryThresholdFils: formatJodInput(entry.freeDeliveryThresholdFils) };
}

export type CityFormValues = z.input<typeof cityFormSchema>;
export type SettingsFormValues = z.input<typeof settingsFormSchema>;
