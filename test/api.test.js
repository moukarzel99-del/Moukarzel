'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-test-'));
process.env.ADMIN_PIN = '424242';
process.env.WHATSAPP_NUMBER = '+961 70 000 000';
process.env.TRUST_PROXY = '1';

const { server } = require('../server.js');
let base;

const admin = { 'x-admin-pin': '424242', 'Content-Type': 'application/json' };
// Each request comes from a different address so the per-customer rate limit stays out of the way.
let caller = 0;
const post = (url, body, headers = { 'Content-Type': 'application/json' }) =>
  fetch(base + url, { method: 'POST', headers: { ...headers, 'x-forwarded-for': `10.0.0.${++caller}` }, body: JSON.stringify(body) });

const validOrder = (overrides = {}) => ({
  items: [
    { id: 'classified', qty: 2 },
    { id: 'chick', qty: 1, options: { cheesy: ['cheddar'], dip: ['bbq'] } },
    { id: 'fries-co', qty: 1, options: { protein: ['beef'], toppings: ['bacon', 'corn'], sauces: ['ranch'] } },
  ],
  type: 'delivery',
  customer: { name: 'Test Customer', phone: '+961 71 123 456' },
  address: 'Main street, building 4, floor 2',
  location: { lat: 33.89, lng: 35.5 },
  notes: 'Ring the bell',
  ...overrides,
});

test.before(() => new Promise((resolve) => server.listen(0, () => {
  base = `http://127.0.0.1:${server.address().port}`;
  resolve();
})));
test.after(() => server.close());

test('menu is public and has the three sections', async () => {
  const menu = await (await fetch(base + '/api/menu')).json();
  assert.deepStrictEqual(menu.categories.map((c) => c.id), ['bites', 'burgers', 'addons']);
  assert.strictEqual(menu.open, true);
});

test('order is priced on the server, including paid options', async () => {
  const body = validOrder();
  body.items[0].price = 0.01; // client-sent prices are ignored
  const res = await post('/api/orders', body);
  assert.strictEqual(res.status, 201);
  const order = await res.json();
  // 2 x 13 + (9 + 1 + 1) + 9 = 46
  assert.strictEqual(order.total, 4600);
  assert.match(order.whatsappUrl, /^https:\/\/wa\.me\/96170000000\?text=/);
  assert.match(decodeURIComponent(order.whatsappUrl), /Total: \$46\.00/);

  const tracked = await (await fetch(`${base}/api/orders/${order.token}`)).json();
  assert.strictEqual(tracked.status, 'new');
  assert.strictEqual(tracked.customer, undefined);
});

test('option rules are enforced', async () => {
  const noProtein = validOrder({ items: [{ id: 'fries-co', qty: 1, options: {} }] });
  assert.strictEqual((await post('/api/orders', noProtein)).status, 400);
  const fourToppings = validOrder({ items: [{ id: 'fries-co', qty: 1, options: { protein: ['beef'], toppings: ['bacon', 'corn', 'dill', 'onions'] } }] });
  assert.strictEqual((await post('/api/orders', fourToppings)).status, 400);
  const twoDips = validOrder({ items: [{ id: 'chick', qty: 1, options: { dip: ['bbq', 'buffalo'] } }] });
  assert.strictEqual((await post('/api/orders', twoDips)).status, 400);
});

test('bad customer details are rejected', async () => {
  assert.strictEqual((await post('/api/orders', validOrder({ customer: { name: 'A', phone: '+961 71 123 456' } }))).status, 400);
  assert.strictEqual((await post('/api/orders', validOrder({ customer: { name: 'Test', phone: 'abc' } }))).status, 400);
  assert.strictEqual((await post('/api/orders', validOrder({ address: '' }))).status, 400);
  assert.strictEqual((await post('/api/orders', validOrder({ items: [] }))).status, 400);
});

test('kitchen endpoints need the PIN', async () => {
  assert.strictEqual((await fetch(base + '/api/admin/orders')).status, 401);
  assert.strictEqual((await fetch(base + '/api/admin/orders', { headers: { 'x-admin-pin': '000000' } })).status, 401);
  const snap = await (await fetch(base + '/api/admin/orders', { headers: admin })).json();
  assert.strictEqual(snap.orders.length, 1);
  assert.strictEqual(snap.orders[0].token, undefined);
  assert.strictEqual(snap.stats.revenue, 4600);
});

test('kitchen can move an order, mark sold out and close the shop', async () => {
  const snap = await (await fetch(base + '/api/admin/orders', { headers: admin })).json();
  const number = snap.orders[0].number;
  const moved = await (await post(`/api/admin/orders/${number}/status`, { status: 'preparing' }, admin)).json();
  assert.strictEqual(moved.orders[0].status, 'preparing');
  assert.strictEqual((await post(`/api/admin/orders/${number}/status`, { status: 'nope' }, admin)).status, 400);

  await post('/api/admin/items/classified', { soldOut: true }, admin);
  assert.strictEqual((await post('/api/orders', validOrder())).status, 409);
  await post('/api/admin/items/classified', { soldOut: false }, admin);

  await post('/api/admin/store', { open: false }, admin);
  assert.strictEqual((await post('/api/orders', validOrder())).status, 409);
  await post('/api/admin/store', { open: true }, admin);
  assert.strictEqual((await post('/api/orders', validOrder({ type: 'pickup', address: '' }))).status, 201);
});

test('one address cannot flood the kitchen with orders', async () => {
  const headers = { 'Content-Type': 'application/json', 'x-forwarded-for': '10.9.9.9' };
  const send = () => fetch(base + '/api/orders', { method: 'POST', headers, body: JSON.stringify(validOrder()) });
  const statuses = [];
  for (let i = 0; i < 10; i++) statuses.push((await send()).status);
  assert.deepStrictEqual(statuses.slice(0, 8), Array(8).fill(201));
  assert.deepStrictEqual(statuses.slice(8), [429, 429]);
});

test('static files are served and paths cannot escape the public folder', async () => {
  assert.strictEqual((await fetch(base + '/')).status, 200);
  assert.strictEqual((await fetch(base + '/kitchen')).status, 200);
  assert.strictEqual((await fetch(base + '/..%2Fconfig.json')).status, 404);
  assert.strictEqual((await fetch(base + '/%2e%2e/server.js')).status, 404);
});
