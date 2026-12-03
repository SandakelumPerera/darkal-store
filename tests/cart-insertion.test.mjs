import assert from 'node:assert/strict';
import test from 'node:test';
import { createCartStore, cartLineKey } from '../lib/cart-store.ts';
import { insertCartSelection } from '../lib/cart-insertion.ts';

const id = (n) => String(n).padStart(24, '0');
const product = (optionKey, quantity = 1) => ({ type: 'product', productId: id(1), optionKey, quantity });

function ready() {
  const store = createCartStore({ getItem: () => null, setItem() {}, removeItem() {} });
  store.setState({ hydrated: true });
  return store;
}

test('new product options open the drawer; repeat additions only increment', () => {
  const store = ready();
  assert.equal(insertCartSelection(store, product('small')), true);
  assert.equal(store.getState().open, true);
  store.getState().setOpen(false);
  assert.equal(insertCartSelection(store, product('small', 2)), true);
  assert.equal(store.getState().open, false);
  assert.equal(insertCartSelection(store, product('large')), true);
  assert.equal(store.getState().open, true);
  assert.deepEqual(store.getState().items.map((item) => item.quantity), [3, 1]);
  store.getState().setOpen(false);
  store.getState().increase(cartLineKey(store.getState().items[0]));
  assert.equal(store.getState().open, false);
});

test('bundle identity and failed inserts keep drawer state correct', () => {
  const store = ready();
  const bundle = { type: 'bundle', offerId: id(2), quantity: 1 };
  assert.equal(insertCartSelection(store, bundle), true);
  store.getState().setOpen(false);
  assert.equal(insertCartSelection(store, bundle), true);
  assert.equal(store.getState().open, false);
  assert.equal(store.getState().items[0].quantity, 2);
  assert.equal(insertCartSelection(store, product('small'), undefined, false), true);
  assert.equal(store.getState().open, false);
  assert.equal(insertCartSelection(store, product('small', 100)), false);
  assert.equal(store.getState().open, false);
});
