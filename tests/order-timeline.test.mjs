import assert from 'node:assert/strict';
import test from 'node:test';
import { orderTimeline } from '../lib/order-timeline.ts';
import { orderActionTarget } from '../data/admin-order.ts';

const createdAt = '2026-12-03T10:00:00.000Z';
const event = (orderStatus, at, fulfillmentStatus = 'UNFULFILLED') => ({
  orderStatus, fulfillmentStatus, paymentStatus: 'UNPAID', at, actor: 'ADMIN',
});

test('delivery stages use real status timestamps and keep upcoming stages inactive', () => {
  const stages = orderTimeline({ method: 'DELIVERY', fulfillmentStatus: 'OUT_FOR_DELIVERY', createdAt, orderStatus: 'SHIPPED',
    statusHistory: [event('PENDING', createdAt), event('CONFIRMED', '2026-12-03T11:00:00.000Z'),
      event('SHIPPED', '2026-12-03T12:00:00.000Z', 'OUT_FOR_DELIVERY')] });
  assert.deepEqual(stages.map(({ stage, state }) => [stage, state]), [
    ['placed', 'past'], ['accepted', 'past'], ['shipped', 'current'], ['completed', 'future'],
  ]);
  assert.equal(stages[2].at, '2026-12-03T12:00:00.000Z');
  assert.equal(stages[3].at, undefined);
});

test('pickup skips shipping, and cancellation ends the timeline at the actual stage', () => {
  assert.deepEqual(orderTimeline({ method: 'PICKUP', fulfillmentStatus: 'UNFULFILLED', createdAt, orderStatus: 'CONFIRMED',
    statusHistory: [event('PENDING', createdAt), event('CONFIRMED', createdAt)] })
    .map(({ stage }) => stage), ['placed', 'accepted', 'completed']);
  assert.deepEqual(orderTimeline({ method: 'DELIVERY', fulfillmentStatus: 'UNFULFILLED', createdAt, orderStatus: 'CANCELLED',
    statusHistory: [event('PENDING', createdAt), event('CANCELLED', createdAt)] })
    .map(({ stage }) => stage), ['placed', 'cancelled']);
  assert.deepEqual(orderTimeline({ method: 'DELIVERY', fulfillmentStatus: 'UNFULFILLED', createdAt, orderStatus: 'CANCELLED',
    statusHistory: [event('PENDING', createdAt), event('CONFIRMED', createdAt), event('CANCELLED', createdAt)] })
    .map(({ stage }) => stage), ['placed', 'accepted', 'cancelled']);
  assert.equal(orderTimeline({ method: 'DELIVERY', fulfillmentStatus: 'OUT_FOR_DELIVERY', createdAt,
    orderStatus: 'CONFIRMED', statusHistory: [event('PENDING', createdAt), event('CONFIRMED', createdAt, 'OUT_FOR_DELIVERY')] })
    .find(({ state }) => state === 'current')?.stage, 'shipped');
});

test('transition rules require shipping only for delivery and leave payment to separate logic', () => {
  assert.equal(orderActionTarget('CONFIRMED', 'OUT_FOR_DELIVERY', 'UNFULFILLED', 'PICKUP'), null);
  assert.equal(orderActionTarget('CONFIRMED', 'COMPLETE', 'UNFULFILLED', 'PICKUP'), 'COMPLETED');
  assert.equal(orderActionTarget('CONFIRMED', 'COMPLETE', 'UNFULFILLED', 'DELIVERY'), null);
  assert.equal(orderActionTarget('SHIPPED', 'COMPLETE', 'OUT_FOR_DELIVERY', 'DELIVERY'), 'COMPLETED');
});
