import 'server-only';
import DiscountCode from '@/models/DiscountCode';

export type ReceiptPromotion = {
  code: string;
  description: { en: string; ar: string };
  expiresAt: Date;
  minimumSubtotalFils: number;
};

export async function selectReceiptPromotion(now = new Date()): Promise<ReceiptPromotion | null> {
  const entry = await DiscountCode.findOne({
    showInOrderReceipt: true,
    isActive: true,
    expiresAt: { $gt: now },
    $or: [{ startsAt: null }, { startsAt: { $lte: now } }],
  }).sort({ createdAt: -1, code: 1 });
  if (!entry) return null;
  return {
    code: entry.code,
    description: { en: entry.description.en, ar: entry.description.ar },
    expiresAt: entry.expiresAt,
    minimumSubtotalFils: entry.minimumSubtotalFils,
  };
}
