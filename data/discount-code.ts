export const discountCodeTypes = ['percentage', 'fixed'] as const;
export const discountCodeMaxLength = 100;

export type DiscountCodeType = (typeof discountCodeTypes)[number];

export type DiscountCodeValues = {
  code: string;
  description: { en: string; ar: string };
  showInOrderReceipt: boolean;
  type: DiscountCodeType;
  // Percentage points for percentage codes, JOD fils for fixed codes.
  value: number;
  minimumSubtotalFils: number;
  isActive: boolean;
  startsAt?: string | null;
  expiresAt: string;
};

export type AdminDiscountCode = DiscountCodeValues & {
  _id: string;
  createdAt: string;
  updatedAt: string;
};
