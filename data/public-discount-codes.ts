import 'server-only';

import connectDB from '@/lib/mongodb';
import DiscountCode from '@/models/DiscountCode';
import { discountCodeAvailability } from '@/utils/discount-code';
import type { DiscountCodeType } from '@/data/discount-code';

export type PublicDiscountCode = {
  code: string; type: DiscountCodeType; value: number;
  minimumSubtotalFils: number; expiresAt: string;
};

export async function getPublicDiscountCodes(now = new Date()): Promise<PublicDiscountCode[]> {
  await connectDB();
  const entries = await DiscountCode.find({ isActive: true, expiresAt: { $gt: now },
    $or: [{ startsAt: null }, { startsAt: { $lte: now } }],
  }).sort({ expiresAt: 1, _id: 1 }).lean();
  return entries.filter((entry) => !discountCodeAvailability(entry, now.getTime()))
    .map(({ code, type, value, minimumSubtotalFils, expiresAt }) => ({
      code, type, value, minimumSubtotalFils, expiresAt: expiresAt.toISOString(),
    }));
}
