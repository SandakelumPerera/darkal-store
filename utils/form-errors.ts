export function getFormErrorMessages(errors: unknown): string[] {
  const messages = new Set<string>();
  const visited = new WeakSet<object>();

  function collect(value: unknown) {
    if (!value || typeof value !== 'object' || visited.has(value)) return;
    visited.add(value);
    const entries = value as Record<string, unknown>;
    if (typeof entries.message === 'string' && entries.message.trim()) messages.add(entries.message);
    for (const [key, child] of Object.entries(entries)) {
      // Field refs can contain DOM nodes/cycles; validation metadata is not a field.
      if (!['ref', 'types', 'message'].includes(key)) collect(child);
    }
  }

  collect(errors);
  return [...messages];
}
