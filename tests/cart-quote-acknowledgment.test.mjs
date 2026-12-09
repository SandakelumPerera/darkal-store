import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import { irbidId } from './helpers/cart-delivery-fixture.mjs';
import {
  cartDeliveryFixture, deliveryRequest, productSelection,
} from './helpers/cart-delivery-fixture.mjs';
import { readQuoteAcknowledgment, quoteAcknowledgmentLifetimeMs } from '../lib/cart-quote-acknowledgment.ts';

test('valid acknowledgments re-read live data; price, fee, fulfillment and coupon changes cannot be acknowledged', async (t) => {
  const state = cartDeliveryFixture(t);
  const input = deliveryRequest();
  const original = (await state.send(input)).body.quotation;
  const acknowledged = { ...input, acknowledgment: original.acknowledgment.token };
  assert.equal((await state.send(acknowledged)).status, 200);
  assert.equal(state.reads.products, 2);
  assert.equal(state.reads.cities, 2);
  state.cities.get('amman').feeFils++;
  let changed = await state.send(acknowledged);
  assert.equal(changed.status, 409);
  assert.equal(changed.body.code, 'quoteChanged');
  assert.deepEqual(changed.body.issues[0].path, ['acknowledgment']);
  state.cities.get('amman').feeFils--;
  state.product.available_options.small++;
  assert.equal((await state.send(acknowledged)).body.code, 'quoteChanged');
  state.product.available_options.small--;
  state.code.value++;
  assert.equal((await state.send(acknowledged)).body.code, 'quoteChanged');
  state.code.value--;
  state.offer.discountFils++;
  assert.equal((await state.send(acknowledged)).body.code, 'quoteChanged');
  state.offer.discountFils--;
  state.settings.freeDeliveryEnabled = true;
  assert.equal((await state.send(acknowledged)).body.code, 'quoteChanged');
  state.settings.freeDeliveryEnabled = false;
  for (const fulfillment of [{ method: 'PICKUP' }, { method: 'DELIVERY', cityIdentifier: irbidId }]) {
    assert.equal((await state.send({ ...acknowledged, fulfillment })).body.code, 'quoteChanged');
  }
  const selectionChanged = { ...acknowledged, items: [{ ...productSelection, quantity: 1 }] };
  assert.equal((await state.send(selectionChanged)).body.code, 'quoteChanged');
  assert.equal((await state.send({ ...acknowledged, discountCode: undefined })).body.code, 'quoteChanged');
  // Presentation-only changes do not change an acknowledged price.
  state.product.name.en = 'New display name';
  state.cities.get('amman').name.ar = 'اسم جديد';
  assert.equal((await state.send(acknowledged)).status, 200);
  const fresh = await state.send({ ...input, fulfillment: { method: 'DELIVERY', cityIdentifier: irbidId } });
  state.cities.get('amman').feeFils = state.cities.get('irbid').feeFils;
  assert.equal((await state.send({
    ...input, acknowledgment: fresh.body.quotation.acknowledgment.token,
  })).body.code, 'quoteChanged');
});

test('tampered, forged, malformed and expired acknowledgments are rejected before database reads', async (t) => {
  const state = cartDeliveryFixture(t);
  const input = deliveryRequest();
  const ack = (await state.send(input)).body.quotation.acknowledgment;
  const [payload, signature] = ack.token.split('.');
  const modified = JSON.parse(Buffer.from(payload, 'base64url').toString());
  modified.fingerprint = '0'.repeat(64);
  const tampered = Buffer.from(JSON.stringify(modified)).toString('base64url') + '.' + signature;
  for (const token of [tampered, payload + '.' + 'A'.repeat(43), 'fake', ack.token + '.extra']) {
    const before = { ...state.reads };
    const result = await state.send({ ...input, acknowledgment: token });
    assert.equal(result.status, 409);
    assert.equal(result.body.code, 'quoteAcknowledgmentInvalid');
    assert.deepEqual(state.reads, before);
  }
  const before = { ...state.reads };
  t.mock.method(Date, 'now', () => ack.expiresAt - 1);
  assert.equal((await state.send({ ...input, acknowledgment: ack.token })).status, 200);
  const beforeExpiry = { ...state.reads };
  assert.ok(beforeExpiry.products > before.products);
  t.mock.method(Date, 'now', () => ack.expiresAt);
  assert.equal((await state.send({ ...input, acknowledgment: ack.token })).body.code, 'quoteAcknowledgmentExpired');
  assert.deepEqual(state.reads, beforeExpiry);
});

test('signed claims enforce version, lifetime, clock and schema; changing signing keys invalidates tokens', async (t) => {
  const state = cartDeliveryFixture(t);
  const quote = (await state.send(deliveryRequest())).body.quotation;
  const token = quote.acknowledgment.token;
  const claims = readQuoteAcknowledgment(token, quote.acknowledgment.issuedAt);
  assert.equal(claims.version, 1);
  assert.equal(claims.expiresAt - claims.issuedAt, quoteAcknowledgmentLifetimeMs);
  assert.throws(() => readQuoteAcknowledgment(token, claims.issuedAt - 1), /Invalid quotation/);
  const signed = (data) => {
    const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
    const signature = createHmac('sha256', process.env.QUOTATION_SIGNING_SECRET)
      .update('chat-spices:cart-quote:v1:' + payload).digest('base64url');
    return payload + '.' + signature;
  };
  for (const values of [
    { ...claims, version: 2 }, { ...claims, expiresAt: claims.expiresAt + 1 },
    { ...claims, finalPayableTotalFils: 1 }, { ...claims, fingerprint: 'bad' },
  ]) assert.throws(() => readQuoteAcknowledgment(signed(values), claims.issuedAt), /Invalid quotation/);
  process.env.QUOTATION_SIGNING_SECRET = 'rotated-quotation-signing-key-with-32-or-more-bytes';
  assert.throws(() => readQuoteAcknowledgment(token), /Invalid quotation/);
  process.env.QUOTATION_SIGNING_SECRET = 'short';
  assert.throws(() => readQuoteAcknowledgment(token), (error) => error.status === 503);
});

test('rechecking acknowledgments still rejects expired offers/coupons and disabled fulfillment', async (t) => {
  const state = cartDeliveryFixture(t);
  const input = deliveryRequest();
  const quote = (await state.send(input)).body.quotation;
  const acknowledged = { ...input, acknowledgment: quote.acknowledgment.token };
  state.offer.expiresAt = new Date(Date.now() - 1);
  assert.equal((await state.send(acknowledged)).body.code, 'offerExpired');
  state.offer.expiresAt = new Date(Date.now() + 3600000);
  state.code.expiresAt = new Date(Date.now() - 1);
  assert.equal((await state.send(acknowledged)).body.code, 'codeExpired');
  state.code.expiresAt = new Date(Date.now() + 3600000);
  state.cities.get('amman').isActive = false;
  assert.equal((await state.send(acknowledged)).body.code, 'cityUnavailable');
  const pickup = { ...input, fulfillment: { method: 'PICKUP' } };
  const pickupQuote = (await state.send(pickup)).body.quotation;
  state.settings.pickupEnabled = false;
  assert.equal((await state.send({ ...pickup, acknowledgment: pickupQuote.acknowledgment.token })).body.code, 'pickupDisabled');
});
