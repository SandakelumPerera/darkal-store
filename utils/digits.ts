/** Normalize Arabic-Indic and Persian digits without changing surrounding text. */
export function normalizeDigits(value: string): string {
  return value.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit <= '\u0669' ? 0x0660 : 0x06f0)),
  );
}

export function parseLocalizedNumber(value: string | number): number {
  return typeof value === 'number' ? value : Number(normalizeDigits(value));
}
