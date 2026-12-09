import { maxAdditionalNotesLength as maxCartNoteLength } from '@/data/form-limits';

export { maxCartNoteLength };

// Notes are customer input, kept separate from the strict pricing request.
export function restoreCartNotes(value: unknown, keys: readonly string[]): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(keys.flatMap((key) => {
    const note = Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : undefined;
    return typeof note === 'string' && note.length ? [[key, note.slice(0, maxCartNoteLength)]] : [];
  }));
}
