import mongoose from 'mongoose';
import AdminUser from '../../models/AdminUser.ts';

export const adminIdentity = { id: '000000000000000000000001', tokenVersion: 0 };

// Real schema/password primitives with an isolated in-memory persistence boundary.
export function adminUserFixture(t, { empty = false, passwordHash = 'unused' } = {}) {
  const records = new Map();
  const seed = { _id: adminIdentity.id, username: 'owner', passwordHash, role: 'OWNER', tokenVersion: 0, isActive: true };
  if (!empty) records.set(seed._id, { ...seed });
  t.mock.method(AdminUser, 'init', async () => AdminUser);
  t.mock.method(AdminUser, 'countDocuments', async () => records.size);
  const matches = (record, filter) => Object.entries(filter).every(([key, value]) => String(record[key]) === String(value));
  const query = (record) => {
    const doc = record ? AdminUser.hydrate(structuredClone(record)) : null;
    const promise = Promise.resolve(doc);
    promise.select = () => promise;
    return promise;
  };
  const find = t.mock.method(AdminUser, 'findOne', (filter) => query([...records.values()].find(record => matches(record, filter))));
  const create = t.mock.method(AdminUser, 'create', async (input) => {
    const doc = new AdminUser(input);
    await doc.validate();
    const record = { ...doc.toObject(), _id: doc._id.toString() };
    if (records.has(record._id) || [...records.values()].some(entry => entry.username === record.username)) {
      throw Object.assign(new Error('duplicate'), { code: 11000 });
    }
    records.set(record._id, record);
    return doc;
  });
  const update = t.mock.method(AdminUser, 'findOneAndUpdate', async (filter, mutation) => {
    const record = [...records.values()].find(record => matches(record, filter));
    if (!record) return null;
    Object.assign(record, mutation.$set);
    for (const [key, value] of Object.entries(mutation.$inc ?? {})) record[key] += value;
    return AdminUser.hydrate(structuredClone(record));
  });
  return { records, seed, find, create, update };
}

export function mockAdminDatabase(t) {
  return t.mock.method(mongoose, 'connect', async () => mongoose);
}
