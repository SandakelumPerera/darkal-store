import assert from 'node:assert/strict';
import test from 'node:test';
import { guestOrderRequestSchema, jordanMobileSchema, orderCustomerSchema } from '../lib/order-validation.ts';
import { checkoutDefaults, checkoutFormSchema } from '../lib/checkout-validation.ts';
import { deliveryRequest } from './helpers/cart-delivery-fixture.mjs';

const customer = { firstName: ' Ahmad ', lastName: ' Ali ', email: ' Ahmad@Example.COM ', mobile: '0791234567' };
const input = () => ({
  ...deliveryRequest(), customer, acknowledgment: 'server-token',
  deliveryAddress: { streetAddress: 'Example street', building: '12' },
});

test('checkout accepts no email and defaults both communication choices off', () => {
  const fields = { ...checkoutDefaults({ cities: [], pickupEnabled: true }), method: 'PICKUP',
    customer: { firstName: 'Ahmad', lastName: 'Ali', email: '', mobile: '0791234567' } };
  const parsed = checkoutFormSchema.parse(fields);
  assert.equal(parsed.customer.email, undefined);
  assert.equal(parsed.customer.mobile, '+962791234567');
  assert.equal(parsed.emailOrderSummary, false);
  assert.equal(parsed.whatsappOrderUpdates, false);
  const order = guestOrderRequestSchema.parse({ ...input(), customer: { ...input().customer, email: undefined } });
  assert.equal(order.customer.email, undefined);
  assert.equal(order.emailOrderSummary, false);
});

test('server rejects a stale email-summary selection after email removal or invalidation', () => {
  for (const email of ['', 'invalid', 'me@mailinator.com']) {
    const result = guestOrderRequestSchema.safeParse({ ...input(), customer: { ...input().customer, email }, emailOrderSummary: true });
    assert.equal(result.success, false);
  }
});

test('valid detailed-summary opt-in and separate WhatsApp choice persist in parsed checkout', () => {
  const parsed = guestOrderRequestSchema.parse({ ...input(), emailOrderSummary: true, whatsappOrderUpdates: true });
  assert.equal(parsed.customer.email, 'ahmad@example.com');
  assert.equal(parsed.emailOrderSummary, true);
  assert.equal(parsed.whatsappOrderUpdates, true);
});

test('customer contracts normalize names, email and Jordanian mobile numbers using mobile metadata', () => {
  assert.deepEqual(orderCustomerSchema.parse(customer), {
    firstName: 'Ahmad', lastName: 'Ali', email: 'ahmad@example.com', mobile: '+962791234567',
  });
  for (const value of ['0791234567', '+962791234567', '00962791234567', '٠٧٩١٢٣٤٥٦٧']) {
    assert.equal(jordanMobileSchema.parse(value), '+962791234567');
  }
  for (const value of ['+12025550123', '061234567', '079123', 'Call 0791234567', 'a'.repeat(33)]) {
    assert.equal(jordanMobileSchema.safeParse(value).success, false);
  }
});

test('names, email and disposable-domain filtering reject invalid or oversized customer data', () => {
  for (const changes of [
    { firstName: '' }, { lastName: ' ' }, { firstName: 'a'.repeat(81) }, { lastName: 'name\ninjected' },
    { email: 'invalid' }, { email: 'person@mailinator.com' }, { email: 'person@sub.mailinator.com' },
    { email: 'person@yopmail.com' }, { mobile: 'invalid' }, { verified: true },
  ]) assert.equal(orderCustomerSchema.safeParse({ ...customer, ...changes }).success, false);
  assert.equal(orderCustomerSchema.safeParse({ ...customer, email: 'person@notmailinator.com' }).success, true);
});

test('order requests require acknowledgments and delivery addresses, reject pickup addresses and price injection', () => {
  const valid = input();
  assert.equal(guestOrderRequestSchema.safeParse(valid).success, true);
  for (const changes of [
    { deliveryAddress: undefined }, { acknowledgment: undefined }, { customer: undefined },
    { notes: 'x'.repeat(2001) }, { notes: 'injected\u0000text' },
    { finalPayableTotalFils: 1 }, { paymentMethod: 'CARD' }, { orderStatus: 'COMPLETED' },
    { deliveryAddress: { streetAddress: '', building: '12' } },
    { deliveryAddress: { streetAddress: 'Street', building: '', city: 'fake' } },
  ]) assert.equal(guestOrderRequestSchema.safeParse({ ...valid, ...changes }).success, false);
  assert.equal(guestOrderRequestSchema.safeParse({ ...valid, fulfillment: { method: 'PICKUP' } }).success, false);
  assert.equal(guestOrderRequestSchema.safeParse({
    ...valid, fulfillment: { method: 'PICKUP' }, deliveryAddress: undefined,
  }).success, true);
  assert.equal(guestOrderRequestSchema.parse({ ...valid, notes: ' Line one\nLine two ' }).notes, 'Line one\nLine two');
});
