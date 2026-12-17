import 'server-only';

import DiscountCode, { type DiscountCodeDocument } from '@/models/DiscountCode';
import type { AdminDiscountCode } from '@/data/discount-code';
import { DiscountCodeError, parseDiscountCode } from '@/lib/discount-code-validation';

function serializeDiscountCode(entry: DiscountCodeDocument): AdminDiscountCode {
  return {
    _id: entry._id.toString(),
    code: entry.code,
    description: { en: entry.description.en, ar: entry.description.ar },
    showInOrderReceipt: entry.showInOrderReceipt,
    type: entry.type,
    value: entry.value,
    minimumSubtotalFils: entry.minimumSubtotalFils,
    isActive: entry.isActive,
    expiresAt: entry.expiresAt.toISOString(),
    ...(entry.startsAt ? { startsAt: entry.startsAt.toISOString() } : {}),
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

export async function listDiscountCodes() {
  const entries = await DiscountCode.find().sort({ createdAt: -1, _id: -1 });
  return entries.map(serializeDiscountCode);
}

async function findDiscountCode(id: string) {
  const entry = await DiscountCode.findById(id);
  if (!entry) throw new DiscountCodeError('notFound', 404);
  return entry;
}

export async function getDiscountCode(id: string) {
  return serializeDiscountCode(await findDiscountCode(id));
}

export async function createDiscountCode(input: unknown, now = new Date()) {
  const values = parseDiscountCode(input, now, now);
  await DiscountCode.init();
  const entry = new DiscountCode({ ...values, createdAt: now });
  await entry.save();
  return serializeDiscountCode(entry);
}

export async function updateDiscountCode(id: string, input: unknown, now = new Date()) {
  const entry = await findDiscountCode(id);
  const values = parseDiscountCode(input, entry.createdAt, now, entry.expiresAt, entry.startsAt);
  await DiscountCode.init();
  entry.set(values);
  await entry.save();
  return serializeDiscountCode(entry);
}

export async function deleteDiscountCode(id: string) {
  if (!await DiscountCode.findByIdAndDelete(id)) throw new DiscountCodeError('notFound', 404);
}
