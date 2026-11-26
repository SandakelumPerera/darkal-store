import { z } from 'zod';

export const validDeliveryFils = (value: number) => Number.isSafeInteger(value) && value >= 0;
const money = z.number({ error: 'amountInvalid' }).refine(validDeliveryFils, 'amountInvalid');
const text = (maximum: number) => z.string().trim().max(maximum, 'textInvalid');
const bilingual = (maximum: number, required = false) => z.strictObject({
  en: required ? text(maximum).min(1, 'nameInvalid') : text(maximum),
  ar: required ? text(maximum).min(1, 'nameInvalid') : text(maximum),
});

export const cityIdentifier = z.string().trim().toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'identifierInvalid').max(64, 'identifierInvalid');

export const deliveryCitySchema = z.strictObject({
  identifier: cityIdentifier,
  name: bilingual(100, true),
  feeFils: money,
  isActive: z.boolean(),
});

export const deliverySettingsSchema = z.strictObject({
  freeDeliveryEnabled: z.boolean(),
  freeDeliveryThresholdFils: money,
  pickupEnabled: z.boolean(),
  pickupLocation: z.strictObject({
    name: bilingual(100),
    address: bilingual(500),
    instructions: bilingual(1000).default({ en: '', ar: '' }),
  }),
}).superRefine((values, ctx) => {
  if (!values.pickupEnabled) return;
  for (const field of ['name', 'address'] as const) {
    for (const locale of ['en', 'ar'] as const) {
      if (!values.pickupLocation[field][locale]) {
        ctx.addIssue({ code: 'custom', path: ['pickupLocation', field, locale], message: 'pickupRequired' });
      }
    }
  }
});

export const deliverySelectionSchema = z.discriminatedUnion('method', [
  z.strictObject({ method: z.literal('DELIVERY'), cityIdentifier }),
  z.strictObject({ method: z.literal('PICKUP') }),
]);

export class DeliveryError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function parseDelivery<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new DeliveryError(parsed.error.issues[0]?.message ?? 'invalidRequest');
  return parsed.data;
}
