import { normalizeDigits } from '@/utils/digits';

function normalizeLocalInput(value: string) {
  const trimFraction = value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value;
  return trimFraction.length === 19 && trimFraction.endsWith(':00') ? trimFraction.slice(0, 16) : trimFraction;
}

export function toLocalDateInput(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return normalizeLocalInput(local.toISOString().slice(0, 23));
}

export function parseLocalDateInput(value: string, previous?: Date) {
  value = normalizeDigits(value);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) return undefined;
  const normalized = normalizeLocalInput(value);
  if (previous && normalized === toLocalDateInput(previous)) return previous;

  const date = new Date(value);
  if (Number.isFinite(date.getTime()) && normalized === toLocalDateInput(date)) return date;
}
