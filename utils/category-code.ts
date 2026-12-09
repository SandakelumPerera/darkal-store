export function generateCategoryCode(name: string) {
  const letters = name.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z]/gi, '').toUpperCase();
  return letters ? letters.slice(0, 3).padEnd(3, 'X') : '';
}

export function normalizeCategoryCode(value: string) {
  const code = value.normalize('NFKC').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) throw new Error('invalidCode');
  return code;
}
