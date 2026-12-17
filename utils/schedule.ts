// A null start means "start immediately". Resolve it using the server clock on write.
export function scheduleError(
  start: Date | null | undefined,
  end: Date | null | undefined,
  now = Date.now(),
  previous?: { start?: Date | null; end?: Date | null },
) {
  const startUnchanged = Boolean(
    start && previous?.start && start.getTime() === previous.start.getTime(),
  );
  const endUnchanged = Boolean(
    end && previous?.end && end.getTime() === previous.end.getTime(),
  );
  if (start && (!Number.isFinite(start.getTime()) || (!startUnchanged && start.getTime() < now))) {
    return 'startPast';
  }
  if (end && (!Number.isFinite(end.getTime()) || (!endUnchanged && end.getTime() <= now))) {
    return 'expiryPast';
  }
  if (start && end && end.getTime() <= start.getTime()) return 'rangeInvalid';
}
