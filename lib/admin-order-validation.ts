import { z } from 'zod';
import { adminOrderActions } from '@/data/admin-order';
import { orderReferencePattern } from '@/data/order';

export const adminOrderReferenceSchema = z.string().regex(orderReferencePattern);
export const adminOrderMutationSchema = z.strictObject({
  action: z.enum(adminOrderActions),
  revision: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 1),
});
export class AdminOrderError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status = 400) { super(code); this.code = code; this.status = status; }
}
