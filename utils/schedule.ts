// A null start means "start immediately". Resolve it using the server clock on write.
export function scheduleError(start: Date | null | undefined, end: Date | null | undefined, now = Date.now()) {
  if (start && (!Number.isFinite(start.getTime()) || start.getTime() < now)) return 'startPast';
  if (end && (!Number.isFinite(end.getTime()) || end.getTime() <= now)) return 'expiryPast';
  if (start && end && end.getTime() <= start.getTime()) return 'rangeInvalid';
}
