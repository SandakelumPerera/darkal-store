import test from 'node:test';
import assert from 'node:assert/strict';
import OrderNotification from '../models/OrderNotification.ts';
import Order from '../models/Order.ts';
import { notificationRecipients, enqueueOrderNotifications } from '../lib/notifications/service.ts';
import { buildWhatsAppTemplate, itemizedBill, sendWhatsApp } from '../lib/notifications/whatsapp.ts';

const snapshot = { customer: { firstName: 'A', lastName: 'B', mobile: '+962791234567', email: 'a@example.com' },
  emailOrderSummary: true, whatsappOrderUpdates: true,
  deliveryAddress: { streetAddress: 'Main Street', building: '4' },
  quotation: { items: [{ type: 'product', productId: 'product-1', optionKey: '250 g', quantity: 2,
    presentation: { name: { en: 'Cumin', ar: 'كمون' } }, effectiveUnitPriceFils: 1500, lineTotalFils: 3000, discount: null }],
    merchandiseSubtotalFils: 3000, discountAmountFils: 500, appliedDiscountCode: { code: 'SAVE', discountAmountFils: 500 },
    fulfillment: { method: 'DELIVERY', deliveryFeeFils: 1000, city: { name: { en: 'Amman', ar: 'عمّان' } } },
    finalPayableTotalFils: 3500 } };
const order = { reference: 'CS-20261206-ABCDEF123456', snapshot };

test('recipient selection keeps admin and customer choices independent', (t) => {
  t.mock.method(console, 'error', () => {});
  const before = { adminEmail: process.env.ORDER_ADMIN_EMAIL, adminPhone: process.env.WHATSAPP_ADMIN_RECIPIENT,
    received: process.env.WHATSAPP_ORDER_RECEIVED_ENABLED };
  process.env.ORDER_ADMIN_EMAIL = 'admin@example.com'; process.env.WHATSAPP_ADMIN_RECIPIENT = '+962790000000';
  process.env.WHATSAPP_ORDER_RECEIVED_ENABLED = 'true';
  t.after(() => { if (before.adminEmail === undefined) delete process.env.ORDER_ADMIN_EMAIL; else process.env.ORDER_ADMIN_EMAIL = before.adminEmail;
    if (before.adminPhone === undefined) delete process.env.WHATSAPP_ADMIN_RECIPIENT; else process.env.WHATSAPP_ADMIN_RECIPIENT = before.adminPhone;
    if (before.received === undefined) delete process.env.WHATSAPP_ORDER_RECEIVED_ENABLED; else process.env.WHATSAPP_ORDER_RECEIVED_ENABLED = before.received; });
  const recipients = notificationRecipients(order, 'RECEIVED');
  assert.equal(recipients.length, 4);
  assert.deepEqual(recipients.map(item => `${item.recipientType}:${item.channel}`).sort(),
    ['admin:email', 'admin:whatsapp', 'customer:email', 'customer:whatsapp']);
  assert.deepEqual(notificationRecipients({ ...order, snapshot: { ...snapshot, emailOrderSummary: false, whatsappOrderUpdates: false } }, 'RECEIVED')
    .map(item => item.recipientType), ['admin', 'admin']);
  assert.deepEqual(notificationRecipients(order, 'COMPLETED').map(item => `${item.recipientType}:${item.channel}`), ['customer:email']);
});

test('repeated enqueue uses stable keys and disabled WhatsApp stays skipped', async (t) => {
  const old = process.env.WHATSAPP_ENABLED;
  process.env.WHATSAPP_ENABLED = 'false';
  t.after(() => { if (old === undefined) delete process.env.WHATSAPP_ENABLED; else process.env.WHATSAPP_ENABLED = old; });
  t.mock.method(console, 'error', () => {});
  t.mock.method(OrderNotification, 'init', async () => OrderNotification);
  t.mock.method(Order, 'updateOne', async () => ({}));
  const rows = new Map();
  t.mock.method(OrderNotification, 'updateOne', async (filter, update) => {
    if (!rows.has(filter.key)) rows.set(filter.key, update.$setOnInsert);
  });
  await enqueueOrderNotifications(order, 'ACCEPTED', 'en');
  await enqueueOrderNotifications(order, 'ACCEPTED', 'en');
  assert.equal(rows.size, 2);
  assert.deepEqual([...rows.values()].map(row => `${row.channel}:${row.status}`).sort(), ['email:pending', 'whatsapp:skipped']);
  assert.ok([...rows.values()].every(row => row.attempts === 0));
});

test('accepted, shipped and cancelled templates use the saved bill and mocked Cloud API', async (t) => {
  const old = Object.fromEntries(['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID',
    'WHATSAPP_TEMPLATE_CUSTOMER_ACCEPTED', 'WHATSAPP_TEMPLATE_CUSTOMER_SHIPPED', 'WHATSAPP_TEMPLATE_CUSTOMER_CANCELLED']
    .map(key => [key, process.env[key]]));
  Object.assign(process.env, { WHATSAPP_ACCESS_TOKEN: 'test-token', WHATSAPP_PHONE_NUMBER_ID: '12345',
    WHATSAPP_TEMPLATE_CUSTOMER_ACCEPTED: 'order_accepted', WHATSAPP_TEMPLATE_CUSTOMER_SHIPPED: 'order_shipped',
    WHATSAPP_TEMPLATE_CUSTOMER_CANCELLED: 'order_cancelled' });
  t.after(() => { for (const [key, value] of Object.entries(old)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    calls.push(JSON.parse(options.body));
    return Response.json({ messages: [{ id: `wamid.${calls.length}` }] });
  });
  const bill = itemizedBill(order.reference, snapshot, 'en');
  assert.match(bill, /Cumin \(250 g\) × 2/);
  assert.match(bill, /Discount code SAVE/);
  assert.match(bill, /Total, cash on delivery: JOD\s*3\.50/);
  for (const event of ['ACCEPTED', 'SHIPPED', 'CANCELLED']) {
    const payload = buildWhatsAppTemplate(snapshot.customer.mobile, event, order.reference, snapshot, 'en', 'customer');
    const expected = calls.length + 1;
    assert.equal(await sendWhatsApp(payload), `wamid.${expected}`);
  }
  assert.deepEqual(calls.map(call => call.template.name), ['order_accepted', 'order_shipped', 'order_cancelled']);
  assert.equal(calls[0].template.components[0].parameters[1].text, bill);
});
