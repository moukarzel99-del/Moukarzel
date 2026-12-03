'use strict';

// Classified Burger — ordering site + kitchen dashboard.
// Zero dependencies: plain Node http server, JSON file storage.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const PORT = Number(process.env.PORT) || 3000;

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const menu = JSON.parse(fs.readFileSync(path.join(ROOT, 'menu.json'), 'utf8'));

const WHATSAPP_NUMBER = String(process.env.WHATSAPP_NUMBER || config.whatsappNumber || '').replace(/\D/g, '');
let ADMIN_PIN = process.env.ADMIN_PIN || '';
if (!ADMIN_PIN) {
  ADMIN_PIN = String(crypto.randomInt(100000, 1000000));
  console.log(`ADMIN_PIN is not set. Temporary kitchen PIN for this run: ${ADMIN_PIN}`);
}

const STATUSES = ['new', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled'];
const ACTIVE = new Set(['new', 'preparing', 'ready', 'out_for_delivery']);

const itemsById = new Map();
for (const cat of menu) for (const item of cat.items) itemsById.set(item.id, item);

// ---------- storage ----------

let store = { nextNumber: 1001, orders: [], soldOut: [], open: true };
fs.mkdirSync(DATA_DIR, { recursive: true });
if (fs.existsSync(STORE_FILE)) {
  store = { ...store, ...JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) };
}

function save() {
  const tmp = STORE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store));
  fs.renameSync(tmp, STORE_FILE);
}

// ---------- helpers ----------

const cents = (n) => Math.round(Number(n) * 100);
const money = (c) => `${config.currencySymbol}${(c / 100).toFixed(2)}`;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function cleanText(value, max) {
  if (value == null) return '';
  if (typeof value !== 'string') throw new HttpError(400, 'Invalid text field.');
  // Strip control characters, collapse whitespace.
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function localDay(iso) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone }).format(new Date(iso));
  } catch {
    return new Date(iso).toISOString().slice(0, 10);
  }
}

const hits = new Map();
function rateLimit(req, bucket, max, windowMs) {
  // Behind a hosting proxy (TRUST_PROXY=1) the real client is the last address the proxy appended.
  const forwarded = process.env.TRUST_PROXY === '1' ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : '';
  const ip = forwarded || req.socket.remoteAddress || '';
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new HttpError(429, 'Too many requests. Please wait a moment and try again.');
  recent.push(now);
  hits.set(key, recent);
}
setInterval(() => {
  const now = Date.now();
  for (const [key, times] of hits) if (times.every((t) => now - t > 3600_000)) hits.delete(key);
}, 600_000).unref();

function requireAdmin(req) {
  const given = Buffer.from(String(req.headers['x-admin-pin'] || ''));
  const expected = Buffer.from(ADMIN_PIN);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    rateLimit(req, 'badpin', 10, 60_000);
    throw new HttpError(401, 'Wrong PIN.');
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 50_000) {
        reject(new HttpError(413, 'Request too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('not an object');
        resolve(body);
      } catch {
        reject(new HttpError(400, 'Invalid request.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

// ---------- order logic ----------

// Prices are always computed here from menu.json; the client's numbers are never trusted.
function buildLines(input) {
  if (!Array.isArray(input) || input.length === 0) throw new HttpError(400, 'Your order is empty.');
  if (input.length > 40) throw new HttpError(400, 'Too many items in one order.');
  return input.map((line) => {
    const item = line && typeof line === 'object' ? itemsById.get(line.id) : null;
    if (!item) throw new HttpError(400, 'An item in your order is no longer on the menu.');
    if (store.soldOut.includes(item.id)) throw new HttpError(409, `${item.name} is sold out. Please remove it from your order.`);
    const qty = Number(line.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) throw new HttpError(400, `Invalid quantity for ${item.name}.`);

    const chosen = line.options && typeof line.options === 'object' ? line.options : {};
    let unit = cents(item.price);
    const options = [];
    for (const group of item.options || []) {
      const ids = chosen[group.id] === undefined ? [] : chosen[group.id];
      if (!Array.isArray(ids) || new Set(ids).size !== ids.length) throw new HttpError(400, `Invalid options for ${item.name}.`);
      if (ids.length < group.min || ids.length > group.max) {
        throw new HttpError(400, `${item.name}: "${group.name}" needs ${group.min === group.max ? group.min : `${group.min} to ${group.max}`} selection(s).`);
      }
      const names = ids.map((id) => {
        const choice = group.choices.find((c) => c.id === id);
        if (!choice) throw new HttpError(400, `Invalid options for ${item.name}.`);
        unit += cents(choice.price);
        return choice.name;
      });
      if (names.length) options.push({ group: group.name, choices: names });
    }
    return { id: item.id, name: item.name, qty, unit, options, note: cleanText(line.note, 140) };
  });
}

function whatsappText(order) {
  const out = [];
  out.push(`*New order #${order.number}* - ${config.name}`);
  out.push(`${order.type === 'delivery' ? 'Delivery' : 'Pickup'} | Cash on ${order.type === 'delivery' ? 'delivery' : 'pickup'}`);
  out.push('');
  for (const line of order.lines) {
    out.push(`${line.qty}x ${line.name} - ${money(line.unit * line.qty)}`);
    for (const opt of line.options) out.push(`   ${opt.group}: ${opt.choices.join(', ')}`);
    if (line.note) out.push(`   Note: ${line.note}`);
  }
  out.push('');
  if (order.deliveryFee) {
    out.push(`Subtotal: ${money(order.subtotal)}`);
    out.push(`Delivery: ${money(order.deliveryFee)}`);
  }
  out.push(`*Total: ${money(order.total)}*`);
  out.push('');
  out.push(`Name: ${order.customer.name}`);
  out.push(`Phone: ${order.customer.phone}`);
  if (order.type === 'delivery') out.push(`Address: ${order.address}`);
  if (order.location) out.push(`Location: https://maps.google.com/?q=${order.location.lat},${order.location.lng}`);
  if (order.notes) out.push(`Notes: ${order.notes}`);
  return out.join('\n');
}

function whatsappUrl(order) {
  if (!WHATSAPP_NUMBER) return null;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappText(order))}`;
}

function createOrder(body) {
  if (!store.open) throw new HttpError(409, 'We are closed right now. Please check back later.');

  const lines = buildLines(body.items);
  const type = body.type === 'pickup' && config.pickupEnabled ? 'pickup' : body.type === 'delivery' ? 'delivery' : null;
  if (!type) throw new HttpError(400, 'Please choose delivery or pickup.');

  const customer = body.customer && typeof body.customer === 'object' ? body.customer : {};
  const name = cleanText(customer.name, 60);
  const phone = cleanText(customer.phone, 25);
  if (name.length < 2) throw new HttpError(400, 'Please enter your name.');
  if (!/^\+?[\d\s()-]{7,24}$/.test(phone) || phone.replace(/\D/g, '').length < 7) {
    throw new HttpError(400, 'Please enter a valid phone number.');
  }

  let address = '';
  let location = null;
  if (type === 'delivery') {
    address = cleanText(body.address, 300);
    if (address.length < 5) throw new HttpError(400, 'Please enter your delivery address.');
    if (body.location && typeof body.location === 'object') {
      const lat = Number(body.location.lat);
      const lng = Number(body.location.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        location = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
      }
    }
  }

  const subtotal = lines.reduce((sum, l) => sum + l.unit * l.qty, 0);
  if (subtotal < cents(config.minOrder)) throw new HttpError(400, `Minimum order is ${money(cents(config.minOrder))}.`);
  const deliveryFee = type === 'delivery' ? cents(config.deliveryFee) : 0;

  const order = {
    number: store.nextNumber++,
    token: crypto.randomBytes(16).toString('hex'),
    status: 'new',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    type,
    payment: 'cash',
    customer: { name, phone },
    address,
    location,
    notes: cleanText(body.notes, 300),
    lines,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
  };
  store.orders.push(order);
  save();
  return order;
}

// What the customer may see about their own order (looked up by secret token).
function publicOrder(order) {
  return {
    number: order.number,
    token: order.token,
    status: order.status,
    createdAt: order.createdAt,
    type: order.type,
    lines: order.lines,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    whatsappUrl: whatsappUrl(order),
  };
}

function publicMenu() {
  return {
    config: {
      name: config.name,
      tagline: config.tagline,
      currencySymbol: config.currencySymbol,
      instagram: config.instagram,
      deliveryFee: config.deliveryFee,
      deliveryFeeNote: config.deliveryFeeNote,
      minOrder: config.minOrder,
      pickupEnabled: config.pickupEnabled,
    },
    open: store.open,
    categories: menu.map((cat) => ({
      ...cat,
      items: cat.items.map((item) => ({ ...item, soldOut: store.soldOut.includes(item.id) })),
    })),
  };
}

function adminSnapshot() {
  const today = localDay(new Date().toISOString());
  const dayAgo = Date.now() - 24 * 3600_000;
  const orders = store.orders
    .filter((o) => ACTIVE.has(o.status) || Date.parse(o.createdAt) > dayAgo)
    .map(({ token, ...rest }) => rest);
  const todays = store.orders.filter((o) => localDay(o.createdAt) === today && o.status !== 'cancelled');
  return {
    open: store.open,
    soldOut: store.soldOut,
    orders,
    stats: { count: todays.length, revenue: todays.reduce((sum, o) => sum + o.total, 0) },
    whatsappConfigured: Boolean(WHATSAPP_NUMBER),
  };
}

// ---------- routing ----------

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method;

  if (method === 'GET' && url.pathname === '/api/menu') return sendJson(res, 200, publicMenu());

  if (method === 'POST' && url.pathname === '/api/orders') {
    rateLimit(req, 'order', 8, 10 * 60_000);
    const order = createOrder(await readJson(req));
    return sendJson(res, 201, publicOrder(order));
  }

  if (method === 'GET' && parts[1] === 'orders' && parts.length === 3) {
    rateLimit(req, 'track', 120, 60_000);
    const order = /^[0-9a-f]{32}$/.test(parts[2]) && store.orders.find((o) => o.token === parts[2]);
    if (!order) throw new HttpError(404, 'Order not found.');
    return sendJson(res, 200, publicOrder(order));
  }

  if (parts[1] === 'admin') {
    requireAdmin(req);

    if (method === 'GET' && url.pathname === '/api/admin/orders') return sendJson(res, 200, adminSnapshot());

    if (method === 'POST' && parts[2] === 'orders' && parts[4] === 'status' && parts.length === 5) {
      const body = await readJson(req);
      const order = store.orders.find((o) => o.number === Number(parts[3]));
      if (!order) throw new HttpError(404, 'Order not found.');
      if (!STATUSES.includes(body.status)) throw new HttpError(400, 'Invalid status.');
      order.status = body.status;
      order.updatedAt = new Date().toISOString();
      save();
      return sendJson(res, 200, adminSnapshot());
    }

    if (method === 'POST' && parts[2] === 'items' && parts.length === 4) {
      const body = await readJson(req);
      if (!itemsById.has(parts[3])) throw new HttpError(404, 'Item not found.');
      store.soldOut = store.soldOut.filter((id) => id !== parts[3]);
      if (body.soldOut) store.soldOut.push(parts[3]);
      save();
      return sendJson(res, 200, adminSnapshot());
    }

    if (method === 'POST' && url.pathname === '/api/admin/store') {
      const body = await readJson(req);
      store.open = Boolean(body.open);
      save();
      return sendJson(res, 200, adminSnapshot());
    }
  }

  throw new HttpError(404, 'Not found.');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  if (rel === '/kitchen') rel = '/kitchen.html';
  const file = path.join(PUBLIC_DIR, path.normalize(rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) throw new HttpError(404, 'Not found.');
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new HttpError(404, 'Not found.');
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'"
  );
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else serveStatic(req, res, url);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    if (!res.headersSent) sendJson(res, status, { error: status === 500 ? 'Something went wrong. Please try again.' : err.message });
    else res.end();
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`${config.name} ordering is running on http://localhost:${PORT}`);
    console.log(`Kitchen dashboard: http://localhost:${PORT}/kitchen`);
    if (!WHATSAPP_NUMBER) console.log('WhatsApp number is not set yet: orders reach the dashboard only.');
  });
}

module.exports = { server };
