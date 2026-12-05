export function normalizeCategoryCode(value: string) {
  const code = value.normalize('NFKC').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9]{1,15}$/.test(code)) throw new Error('invalidCode');
  return code;
}
