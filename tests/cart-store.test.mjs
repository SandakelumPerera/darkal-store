import assert from 'node:assert/strict';
import test from 'node:test';
import { cartLineKey, cartStorageKey, cartUnitCount, createCartStore } from '../lib/cart-store.ts';

const id = (n) => String(n).padStart(24, '0');
function memoryStorage(value) {
  const data = new Map(value ? [[cartStorageKey, JSON.stringify({ state: value, version: 1 })]] : []);
  return {
    data, getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key),
  };
}
async function ready(storage = memoryStorage()) {
  const store = createCartStore(storage);
  await store.persist.rehydrate();
  store.setState({ hydrated: true });
  return store;
}

test('cart remains empty until hydration and blocks premature additions', async () => {
  const storage = memoryStorage({ items: [{ type: 'bundle', offerId: id(2), quantity: 2 }] });
  const store = createCartStore(storage);
  assert.equal(store.getState().hydrated, false);
  assert.deepEqual(store.getState().items, []);
  assert.equal(store.getState().addProduct(id(1), 'small'), false);
  await store.persist.rehydrate();
  store.setState({ hydrated: true });
  assert.equal(store.getState().items[0].quantity, 2);
});

test('identical products merge while different options and bundle selections remain separate', async () => {
  const store = await ready();
  const cart = store.getState();
  assert.equal(cart.addProduct(id(1), 'small', 2), true);
  cart.addProduct(id(1), 'small', 3);
  cart.addProduct(id(1), 'large');
  cart.addBundle(id(2), 2);
  cart.addBundle(id(2));
  assert.equal(store.getState().items.length, 3);
  assert.deepEqual(store.getState().items.map((item) => item.quantity), [5, 1, 3]);
  assert.equal(cartUnitCount(store.getState().items), 9);
  assert.equal(store.getState().open, false);
});

test('adding products and bundles preserves explicit cart visibility even when limits are reached', async () => {
  const store = await ready();
  const cart = store.getState();
  for (const open of [false, true]) {
    cart.clear();
    cart.setOpen(open);
    cart.addProduct(id(1), 'small');
    cart.addProduct(id(1), 'small');
    assert.equal(store.getState().items[0].quantity, 2);
    cart.addBundle(id(2));
    assert.equal(cart.addProduct(id(1), 'small', 0), false);
    cart.setQuantity(cartLineKey(store.getState().items[0]), 100);
    assert.equal(cart.addProduct(id(1), 'small'), false);
    assert.equal(store.getState().open, open);
  }
});

test('quantity actions, removing indivisible bundles, discount replacement/removal and clearing work', async () => {
  const store = await ready();
  const cart = store.getState();
  cart.addProduct(id(1), 'small');
  cart.addBundle(id(2), 2);
  const key = cartLineKey(store.getState().items[0]);
  cart.increase(key); cart.increase(key); cart.decrease(key);
  assert.equal(store.getState().items[0].quantity, 2);
  assert.equal(cart.setQuantity(key, 10), true);
  assert.equal(cart.applyCode(' save '), true);
  assert.equal(store.getState().discountCode, 'SAVE');
  assert.equal(cart.applyCode('next'), true);
  assert.equal(store.getState().discountCode, 'NEXT');
  cart.removeCode();
  assert.equal(store.getState().discountCode, undefined);
  cart.remove(cartLineKey(store.getState().items[1]));
  assert.equal(store.getState().items.length, 1);
  cart.clear();
  assert.deepEqual(store.getState().items, []);
});

test('quantity and request limits reject invalid changes without damaging prior selections', async () => {
  const store = await ready();
  const cart = store.getState();
  cart.addProduct(id(1), 'small', 99);
  const key = cartLineKey(store.getState().items[0]);
  for (const value of [0, -1, 101, 1.5, NaN, Infinity, '2']) assert.equal(cart.setQuantity(key, value), false);
  for (const value of [0, -1, 2]) assert.equal(cart.addProduct(id(1), 'small', value), false);
  assert.equal(store.getState().items[0].quantity, 99);
  cart.increase(key);
  assert.equal(cart.increase(key), false);
  assert.equal(store.getState().notice, 'limit');
  cart.clear();
  for (let n = 1; n <= 10; n++) assert.equal(cart.addBundle(id(n), 100), true);
  assert.equal(cart.addBundle(id(11)), false);
  cart.clear();
  for (let n = 1; n <= 50; n++) assert.equal(cart.addBundle(id(n)), true);
  assert.equal(cart.addBundle(id(51)), false);
  assert.equal(cart.applyCode(''), false);
});

test('persistence stores selections, customer notes and one code, not metadata, prices or Sheet state', async () => {
  const storage = memoryStorage();
  const store = await ready(storage);
  store.getState().addProduct(id(1), 'small', 3, { name: { en: 'Pepper', ar: 'فلفل' }, image: '/pepper.jpg' });
  store.getState().applyCode('save');
  const saved = JSON.parse(storage.data.get(cartStorageKey)).state;
  assert.deepEqual(Object.keys(saved).sort(), ['discountCode', 'items', 'lineHistory', 'notes']);
  assert.deepEqual(Object.keys(saved.items[0]).sort(), ['optionKey', 'productId', 'quantity', 'type']);
  const restored = await ready(storage);
  assert.equal(restored.getState().items[0].quantity, 3);
  assert.equal(restored.getState().discountCode, 'SAVE');
  assert.deepEqual(restored.getState().details, {});
  assert.equal(restored.getState().open, false);
  assert.deepEqual(restored.getState().notes, {});
});

test('hydration coalesces valid duplicate selections and rejects corrupted or excessive persisted data visibly', async () => {
  const item = { type: 'product', productId: id(1), optionKey: 'small', quantity: 2 };
  const merged = await ready(memoryStorage({ items: [item, item], discountCode: ' save ' }));
  assert.equal(merged.getState().items.length, 1);
  assert.equal(merged.getState().items[0].quantity, 4);
  for (const items of [[{ ...item, price: 1 }], [{ ...item, quantity: -1 }], [
    { ...item, quantity: 60 }, { ...item, quantity: 60 },
  ]]) {
    const store = await ready(memoryStorage({ items }));
    assert.deepEqual(store.getState().items, []);
    assert.equal(store.getState().notice, 'storage');
  }
  const storage = memoryStorage();
  storage.data.set(cartStorageKey, 'not json');
  const corrupt = await ready(storage);
  assert.equal(corrupt.getState().notice, 'storage');
});

test('unavailable localStorage degrades to an in-memory cart with a visible notice', async () => {
  const blocked = () => { throw new Error('storage blocked'); };
  const store = await ready({ getItem: blocked, setItem: blocked, removeItem: blocked });
  assert.equal(store.getState().addBundle(id(2)), true);
  await Promise.resolve();
  assert.equal(store.getState().items.length, 1);
  assert.equal(store.getState().notice, 'storage');
});

test('product and bundle notes persist separately without changing selections or pricing requests', async () => {
  const storage = memoryStorage();
  const store = await ready(storage);
  const cart = store.getState();
  cart.addProduct(id(1), 'small');
  cart.addBundle(id(2));
  const selections = store.getState().items;
  const [productKey, bundleKey] = selections.map(cartLineKey);
  assert.equal(cart.setNote(productKey, 'Please grind finely.'), true);
  assert.equal(cart.setNote(bundleKey, 'Gift for a friend'), true);
  assert.equal(store.getState().items, selections);
  cart.increase(productKey);
  cart.addProduct(id(1), 'small');
  assert.equal(store.getState().notes[productKey], 'Please grind finely.');
  const restored = await ready(storage);
  assert.equal(restored.getState().notes[bundleKey], 'Gift for a friend');
  assert.deepEqual(Object.keys(restored.getState().items[0]).sort(), ['optionKey', 'productId', 'quantity', 'type']);
  restored.getState().remove(productKey);
  assert.equal(restored.getState().notes[productKey], undefined);
  assert.equal(restored.getState().setNote(bundleKey, ''), true);
  assert.deepEqual(restored.getState().notes, {});
  restored.getState().setNote(bundleKey, 'A note');
  restored.getState().clear();
  assert.deepEqual(restored.getState().notes, {});
});

test('notes are bounded and restored only for existing cart selections', async () => {
  const item = { type: 'bundle', offerId: id(2), quantity: 1 };
  const key = cartLineKey(item);
  const store = await ready(memoryStorage({ items: [item], notes: {
    [key]: 'a'.repeat(1001), orphan: 'Not a current selection',
  } }));
  assert.equal(store.getState().notes[key].length, 1000);
  assert.equal(store.getState().notes.orphan, undefined);
  assert.equal(store.getState().setNote(key, 'b'.repeat(1001)), false);
  assert.equal(store.getState().setNote('orphan', 'note'), false);
  assert.equal(store.getState().setNote(key, null), false);
  const legacy = await ready(memoryStorage({ items: [item] }));
  assert.deepEqual(legacy.getState().notes, {});
  const malformed = await ready(memoryStorage({ items: [item], notes: { [key]: 42 } }));
  assert.deepEqual(malformed.getState().notes, {});
  assert.equal(malformed.getState().items.length, 1);
});

test('removing the last product or bundle clears and persists the coupon, with no code when shopping again', async () => {
  for (const type of ['product', 'bundle']) {
    const storage = memoryStorage();
    const store = await ready(storage);
    const cart = store.getState();
    if (type === 'product') cart.addProduct(id(1), 'small');
    else cart.addBundle(id(2));
    cart.applyCode('EXPIRED');
    const key = cartLineKey(store.getState().items[0]);
    cart.remove(key);
    assert.equal(store.getState().discountCode, undefined);
    assert.equal(JSON.parse(storage.data.get(cartStorageKey)).state.discountCode, undefined);
    cart.addProduct(id(1), 'small');
    assert.equal(store.getState().discountCode, undefined);
    cart.applyCode('SAVE');
    cart.clear();
    const restored = await ready(storage);
    assert.equal(restored.getState().discountCode, undefined);
    assert.equal(restored.getState().applyCode('SAVE'), false);
  }
});

test('hydration repairs old empty carts carrying coupons and clears any existing in-memory coupon', async () => {
  const storage = memoryStorage({ items: [], discountCode: 'EXPIRED' });
  const store = await ready(storage);
  assert.equal(store.getState().discountCode, undefined);
  store.getState().addBundle(id(2));
  store.getState().applyCode('SAVE');
  storage.data.set(cartStorageKey, JSON.stringify({ state: { items: [], discountCode: 'OLD' }, version: 1 }));
  await store.persist.rehydrate();
  assert.deepEqual(store.getState().items, []);
  assert.equal(store.getState().discountCode, undefined);
  store.getState().addBundle(id(2));
  assert.equal(store.getState().discountCode, undefined);
});
