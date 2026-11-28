import { parseLocalDateInput, toLocalDateInput } from '@/utils/local-date-input';

export type DateTimeLimits = { disablePast?: boolean; min?: string; max?: string };

export function dateTimeMinimum(limits: DateTimeLimits, now = new Date()) {
  const minimum = limits.min ? parseLocalDateInput(limits.min) : undefined;
  return limits.disablePast && (!minimum || minimum < now) ? now : minimum;
}

export function sameLocalDay(first: Date, second: Date) {
  return first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth()
    && first.getDate() === second.getDate();
}

/** Keep an existing time; use the device's current time for a new selection. */
export function selectDateTime(day: Date, value: string, limits: DateTimeLimits = {}, now = new Date()) {
  const existing = parseLocalDateInput(value);
  const time = toLocalDateInput(existing ?? now).split('T')[1];
  let selected = parseLocalDateInput(`${toLocalDateInput(day).slice(0, 10)}T${time}`);
  if (!selected) return undefined;
  const minimum = dateTimeMinimum(limits, now);
  const maximum = limits.max ? parseLocalDateInput(limits.max) : undefined;
  if (minimum && maximum && minimum > maximum) return undefined;
  if (minimum && selected < minimum) {
    if (!sameLocalDay(day, minimum)) return undefined;
    selected = minimum;
  }
  if (maximum && selected > maximum) {
    if (!sameLocalDay(day, maximum)) return undefined;
    selected = maximum;
  }
  return toLocalDateInput(selected);
}

// Blank start fields are stored as "start immediately" by the API.
export function immediateStartValue(value: string, now = Date.now()) {
  const date = parseLocalDateInput(value);
  return date && date.getTime() <= now ? '' : value;
}
