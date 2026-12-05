export function fieldValue(record, path) {
  return path.split('.').reduce((value, part) => value?.[part], record);
}

export function matchesAdminFilter(record, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === '$or') return expected.some(branch => matchesAdminFilter(record, branch));
    if (key === '$and') return expected.every(branch => matchesAdminFilter(record, branch));
    if (key === '$expr') {
      const customer = record.snapshot.customer;
      const expression = expected.$regexMatch;
      return new RegExp(expression.regex, expression.options).test(`${customer.firstName} ${customer.lastName}`);
    }
    const value = fieldValue(record, key);
    if (expected instanceof RegExp) return expected.test(value ?? '');
    if (expected && typeof expected === 'object' && '$ne' in expected) return value !== expected.$ne;
    if (expected && typeof expected === 'object' && '$exists' in expected) return (value !== undefined) === expected.$exists;
    if (expected && typeof expected === 'object' && '$in' in expected) return expected.$in.some(item => String(item) === String(value));
    return value === expected;
  });
}

export function sortRecords(records, sort) {
  return records.sort((a, b) => {
    for (const [field, direction] of Object.entries(sort)) {
      const x = fieldValue(a, field), y = fieldValue(b, field);
      if (x < y) return -direction;
      if (x > y) return direction;
    }
    return 0;
  });
}
