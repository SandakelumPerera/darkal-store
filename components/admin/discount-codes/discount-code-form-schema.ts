import { z } from 'zod';
import { scheduleError } from '@/utils/schedule';
import { parseLocalizedNumber } from '@/utils/digits';
import { discountCodeTypes, type AdminDiscountCode, type DiscountCodeValues } from '@/data/discount-code';
import { discountCodeText } from '@/lib/discount-code-validation';
import { defaultDiscountExpiry, discountExpiryError, validDiscountValue } from '@/utils/discount-code';

import { parseJodFils, formatJodInput } from '@/utils/money';
import { parseLocalDateInput, toLocalDateInput } from '@/utils/local-date-input';

export { toLocalDateInput as toLocalDiscountExpiry };

const formFields = z.object({
  code: z.string(),
  description: z.object({
    en: z.string().trim().min(1, 'descriptionRequired').max(400, 'descriptionTooLong'),
    ar: z.string().trim().min(1, 'descriptionRequired').max(400, 'descriptionTooLong'),
  }),
  showInOrderReceipt: z.boolean(),
  type: z.enum(discountCodeTypes, { error: 'invalidRequest' }),
  value: z.string(),
  minimumSubtotal: z.string(),
  isActive: z.boolean(),
  expiresAt: z.string(),
  startsAt: z.string().optional(),
});

export type DiscountCodeFormValues = z.input<typeof formFields>;

export function discountCodeFormSchema(entry?: AdminDiscountCode, clock = () => new Date()) {
  return formFields.transform((fields, ctx): DiscountCodeValues => {
    const code = discountCodeText.safeParse(fields.code);
    const amountError = fields.type === 'fixed' ? 'amountInvalid' : 'percentageInvalid';
    const value = fields.type === 'fixed' ? parseJodFils(fields.value) : parseLocalizedNumber(fields.value);
    const minimumSubtotalFils = parseJodFils(fields.minimumSubtotal);
    const previous = entry && new Date(entry.expiresAt);
    const previousStart = entry?.startsAt ? new Date(entry.startsAt) : undefined;
    const expiresAt = parseLocalDateInput(fields.expiresAt, previous);
    const now = clock();
    const startsAt = fields.startsAt ? parseLocalDateInput(fields.startsAt, previousStart) : null;
    const expiryUnchanged = Boolean(previous && expiresAt && expiresAt.getTime() === previous.getTime());
    const expiryError = !expiresAt
      ? 'expiryInvalid'
      : expiryUnchanged
        ? undefined
        : discountExpiryError(expiresAt, entry ? new Date(entry.createdAt) : now, now);

    if (!code.success) ctx.addIssue({ code: 'custom', path: ['code'], message: 'codeInvalid' });
    if (value === undefined || !validDiscountValue(fields.type, value)) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: amountError });
    }
    if (minimumSubtotalFils === undefined) {
      ctx.addIssue({ code: 'custom', path: ['minimumSubtotal'], message: 'subtotalInvalid' });
    }
    if (expiryError) ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: expiryError });
    const scheduleIssue = startsAt === undefined
      ? 'startInvalid'
      : scheduleError(startsAt, expiresAt, now.getTime(), { start: previousStart ?? null, end: previous ?? null });
    if (scheduleIssue) ctx.addIssue({ code: 'custom', path: [scheduleIssue === 'startPast' || scheduleIssue === 'startInvalid' ? 'startsAt' : 'expiresAt'], message: scheduleIssue });
    if (!code.success || ctx.issues.length || value === undefined || minimumSubtotalFils === undefined || !expiresAt) {
      return z.NEVER;
    }

    return { code: code.data, description: fields.description, showInOrderReceipt: fields.showInOrderReceipt,
      type: fields.type, value, minimumSubtotalFils, isActive: fields.isActive, expiresAt: expiresAt.toISOString(),
      ...(fields.startsAt !== undefined ? { startsAt: startsAt?.toISOString() ?? null } : {}) };
  });
}

export function discountCodeDefaults(entry?: AdminDiscountCode, now = new Date()): DiscountCodeFormValues {
  return {
    code: entry?.code ?? '',
    description: entry?.description ?? { en: '', ar: '' },
    showInOrderReceipt: entry?.showInOrderReceipt ?? false,
    type: entry?.type ?? 'percentage',
    value: entry ? (entry.type === 'fixed' ? formatJodInput(entry.value) : String(entry.value)) : '',
    minimumSubtotal: entry ? formatJodInput(entry.minimumSubtotalFils) : '0',
    isActive: entry?.isActive ?? true,
    expiresAt: toLocalDateInput(entry ? new Date(entry.expiresAt) : defaultDiscountExpiry(now)),
    startsAt: entry ? entry.startsAt && Date.parse(entry.startsAt) > now.getTime()
      ? toLocalDateInput(new Date(entry.startsAt)) : ''
      : toLocalDateInput(new Date(now.getTime() + 60_000)),
  };
}
