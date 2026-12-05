import { normalizeDigits } from '@/utils/digits';

export const measuringUnits = ['g', 'kg', 'ml', 'L', 'pcs'] as const;

// Original keys identify options in carts, discounts and orders. Round-trip them
// byte for byte until the administrator actually changes the measurement.
export function parseMeasurement(value: string) {
  const match = normalizeDigits(value).trim().match(/^(\d+(?:\.\d+)?|\.\d+)\s*([^\d\s].*)$/u);
  if (!match || !Number.isFinite(Number(match[1])) || Number(match[1]) <= 0) {
    return { amount: '', unit: '', original: value };
  }
  const rawUnit = match[2].trim();
  const unit = measuringUnits.find(unit => unit.toLowerCase() === rawUnit.toLowerCase()) ?? rawUnit;
  return { amount: match[1], unit, original: value };
}

export function serializeMeasurement(amount: string, unit: string, original?: string) {
  if (original !== undefined) {
    const parsed = parseMeasurement(original);
    if (amount === parsed.amount && unit === parsed.unit) return original;
  }
  const normalized = normalizeDigits(amount).trim();
  if (!/^(\d+(?:\.\d+)?|\.\d+)$/.test(normalized) || !Number.isFinite(Number(normalized)) || Number(normalized) <= 0 || !unit.trim()) {
    throw new Error('Invalid measurement.');
  }
  return `${normalized} ${unit.trim()}`;
}
