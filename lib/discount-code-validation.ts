import { z } from 'zod';
import { scheduleError } from '@/utils/schedule';
import { discountCodeMaxLength, discountCodeTypes } from '@/data/discount-code';
import { defaultDiscountExpiry, discountExpiryError, validDiscountValue, validMinimumSubtotal } from '@/utils/discount-code';

export const discountCodeText = z.string({ error: 'codeInvalid' }).trim().toUpperCase()
  .min(1, 'codeInvalid').max(discountCodeMaxLength, 'codeInvalid');

const requestSchema = z.strictObject({
  code: discountCodeText,
  description: z.strictObject({
    en: z.string({ error: 'descriptionRequired' }).trim().min(1, 'descriptionRequired').max(400, 'descriptionTooLong'),
    ar: z.string({ error: 'descriptionRequired' }).trim().min(1, 'descriptionRequired').max(400, 'descriptionTooLong'),
  }),
  showInOrderReceipt: z.boolean({ error: 'invalidRequest' }).default(false),
  type: z.enum(discountCodeTypes, { error: 'invalidRequest' }),
  value: z.number({ error: 'invalidRequest' }),
  minimumSubtotalFils: z.number({ error: 'subtotalInvalid' }).refine(validMinimumSubtotal, 'subtotalInvalid'),
  isActive: z.boolean({ error: 'invalidRequest' }),
  expiresAt: z.iso.datetime({ offset: true, error: 'expiryInvalid' }).optional(),
  startsAt: z.iso.datetime({ offset: true, error: 'startInvalid' }).nullable().optional(),
}).superRefine(({ type, value }, ctx) => {
  if (!validDiscountValue(type, value)) {
    ctx.addIssue({ code: 'custom', path: ['value'], message: type === 'fixed' ? 'amountInvalid' : 'percentageInvalid' });
  }
});

export class DiscountCodeError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function parseDiscountCode(
  input: unknown,
  createdAt: Date,
  now: Date,
  previousExpiry?: Date,
  previousStart?: Date | null,
) {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    if (issue.path[0] === 'description' && !['descriptionRequired', 'descriptionTooLong'].includes(issue.message)) {
      throw new DiscountCodeError('descriptionRequired');
    }
    throw new DiscountCodeError(issue.code === 'custom' || issue.path.length ? issue.message : 'invalidRequest');
  }

  const { expiresAt: submittedExpiry, startsAt: submittedStart, ...values } = parsed.data;
  if (!submittedExpiry && previousExpiry) throw new DiscountCodeError('expiryInvalid');
  const expiresAt = submittedExpiry ? new Date(submittedExpiry) : defaultDiscountExpiry(createdAt);
  const expiryUnchanged = Boolean(previousExpiry && expiresAt.getTime() === previousExpiry.getTime());
  if (!expiryUnchanged) {
    const issue = discountExpiryError(expiresAt, createdAt, now);
    if (issue) throw new DiscountCodeError(issue);
  }
  const startsAt = submittedStart ? new Date(submittedStart) : null;
  const scheduleIssue = scheduleError(startsAt, expiresAt, now.getTime(), {
    start: previousStart,
    end: previousExpiry,
  });
  if (scheduleIssue) throw new DiscountCodeError(scheduleIssue);
  return { ...values, expiresAt, ...(submittedStart !== undefined ? { startsAt: startsAt ?? now } : {}) };
}
