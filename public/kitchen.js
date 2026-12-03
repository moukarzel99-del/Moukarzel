'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let pin = sessionStorage.getItem('cb_pin') || '';
let menu = null;
let snapshot = null;
let seen = null; // order numbers already announced
let sound = true;
let audio = null;
let ticks = 0;

const money = (c) => `${menu.config.currencySymbol}${(c / 100).toFixed(2)}`;

async function call(path, body) {
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-admin-pin': pin, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || 'Request failed.');
    err.status = res.status;
    throw err;
  }
  return json;
}

function beep() {
  if (!sound || !audio) return;
  [0, 0.25, 0.5].forEach((delay) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.25;
    osc.connect(gain).connect(audio.destination);
    osc.start(audio.currentTime + delay);
    osc.stop(audio.currentTime + delay + 0.15);
  });
}

// ---------- rendering ----------

const NEXT = {
  new: () => ['preparing', 'Accept'],
  preparing: (o) => (o.type === 'delivery' ? ['out_for_delivery', 'Out for delivery'] : ['ready', 'Ready for pickup']),
  ready: () => ['completed', 'Picked up'],
  out_for_delivery: () => ['completed', 'Delivered'],
};

function card(order) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(order.createdAt)) / 60000));
  const [next, label] = NEXT[order.status](order);
  const digits = order.customer.phone.replace(/\D/g, '');
  return `
    <article class="card s-${order.status}">
      <div class="card-head">
        <span class="card-num">#${order.number}</span>
        <span class="card-meta">${order.type} · ${mins} min ago</span>
      </div>
      <div class="card-lines">
        ${order.lines.map((l) => `
          <div class="card-line">${l.qty}× ${esc(l.name)}</div>
          ${l.options.map((o) => `<div class="card-opt">${esc(o.group)}: ${esc(o.choices.join(', '))}</div>`).join('')}
          ${l.note ? `<div class="card-opt">Note: ${esc(l.note)}</div>` : ''}`).join('')}
      </div>
      <div class="card-info">
        <b>${esc(order.customer.name)}</b> ·
        <a href="tel:${esc(digits)}">${esc(order.customer.phone)}</a> ·
        <a href="https://wa.me/${esc(digits)}" target="_blank" rel="noopener">WhatsApp</a><br>
        ${order.address ? `${esc(order.address)}<br>` : ''}
        ${order.location ? `<a href="https://maps.google.com/?q=${order.location.lat},${order.location.lng}" target="_blank" rel="noopener">Open location in Maps</a><br>` : ''}
        ${order.notes ? `<i>Notes: ${esc(order.notes)}</i>` : ''}
      </div>
      <div class="card-total">${money(order.total)} · cash</div>
      <div class="card-actions">
        <button class="btn" type="button" data-order="${order.number}" data-status="${next}">${label}</button>
        <button class="btn ghost cancel" type="button" data-order="${order.number}" data-status="cancelled">Cancel</button>
      </div>
    </article>`;
}

function render() {
  $('#statCount').textContent = `${snapshot.stats.count} order${snapshot.stats.count === 1 ? '' : 's'}`;
  $('#statRevenue').textContent = money(snapshot.stats.revenue);
  const openBtn = $('#openBtn');
  openBtn.textContent = snapshot.open ? 'Open · tap to close' : 'Closed · tap to open';
  openBtn.className = `k-btn ${snapshot.open ? 'on' : 'off'}`;
  $('#waWarn').hidden = snapshot.whatsappConfigured;

  const by = (statuses) => snapshot.orders.filter((o) => statuses.includes(o.status)).sort((a, b) => a.number - b.number);
  const columns = [
    ['New', by(['new'])],
    ['Preparing', by(['preparing'])],
    ['Ready / on the way', by(['ready', 'out_for_delivery'])],
  ];
  $('#board').innerHTML = columns.map(([title, orders]) => `
    <section class="col">
      <h2><span>${title}</span><span>${orders.length}</span></h2>
      ${orders.length ? orders.map(card).join('') : '<p class="none">Nothing here.</p>'}
    </section>`).join('');

  const done = by(['completed', 'cancelled']).reverse();
  $('#doneSummary').textContent = `Finished orders, last 24 hours (${done.length})`;
  $('#doneRows').innerHTML = done.map((o) => `
    <div class="done-row ${o.status}">
      <span>#${o.number} · ${esc(o.customer.name)} · ${o.lines.reduce((n, l) => n + l.qty, 0)} items</span>
      <span>${money(o.total)}</span>
    </div>`).join('');

  $('#menuTab').innerHTML = menu.categories.map((cat) => `
    <h2>${esc(cat.name)}</h2>
    ${cat.items.map((item) => {
      const out = snapshot.soldOut.includes(item.id);
      return `<div class="k-item"><span>${esc(item.name)}</span>
        <button class="k-btn ${out ? 'off' : 'on'}" type="button" data-item="${esc(item.id)}" data-soldout="${out ? '' : '1'}">${out ? 'Sold out' : 'Available'}</button></div>`;
    }).join('')}`).join('');

  const fresh = snapshot.orders.filter((o) => o.status === 'new').length;
  document.title = fresh ? `(${fresh}) NEW ORDER — Kitchen` : 'Kitchen — Classified Burger';
}

function apply(next) {
  snapshot = next;
  const numbers = snapshot.orders.filter((o) => o.status === 'new').map((o) => o.number);
  const arrived = seen ? numbers.some((n) => !seen.has(n)) : numbers.length > 0;
  seen = new Set([...(seen || []), ...numbers]);
  // Beep on arrival, then remind every 30s while an order is still waiting to be accepted.
  if (arrived || (numbers.length && ticks % 6 === 0)) beep();
  render();
}

async function poll() {
  ticks += 1;
  try {
    apply(await call('/api/admin/orders'));
    $('#netWarn').hidden = true;
  } catch (err) {
    if (err.status === 401) return logout();
    $('#netWarn').hidden = false;
  }
}

async function act(path, body) {
  try {
    apply(await call(path, body));
  } catch (err) {
    if (err.status === 401) return logout();
    alert(err.message);
  }
}

// ---------- session ----------

let timer = null;

function logout() {
  clearInterval(timer);
  sessionStorage.removeItem('cb_pin');
  pin = '';
  $('#app').hidden = true;
  $('#login').hidden = false;
}

async function enter() {
  menu = await (await fetch('/api/menu')).json();
  apply(await call('/api/admin/orders'));
  sessionStorage.setItem('cb_pin', pin);
  $('#login').hidden = true;
  $('#app').hidden = false;
  clearInterval(timer);
  timer = setInterval(poll, 5000);
}

$('#login').addEventListener('submit', async (e) => {
  e.preventDefault();
  pin = $('#pin').value.trim();
  // Browsers only allow sound after a tap, so the audio is unlocked here.
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  try {
    await enter();
    $('#loginError').hidden = true;
    $('#pin').value = '';
  } catch (err) {
    $('#loginError').textContent = err.message;
    $('#loginError').hidden = false;
  }
});

document.addEventListener('click', (e) => {
  if (audio && audio.state === 'suspended') audio.resume();
  if (!audio && !$('#app').hidden) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  }

  const status = e.target.closest('[data-order]');
  if (status) {
    if (status.dataset.status === 'cancelled' && !confirm(`Cancel order #${status.dataset.order}?`)) return;
    act(`/api/admin/orders/${status.dataset.order}/status`, { status: status.dataset.status });
    return;
  }

  const item = e.target.closest('[data-item]');
  if (item) return void act(`/api/admin/items/${encodeURIComponent(item.dataset.item)}`, { soldOut: Boolean(item.dataset.soldout) });

  const tab = e.target.closest('[data-tab]');
  if (tab) {
    for (const button of document.querySelectorAll('[data-tab]')) button.classList.toggle('active', button === tab);
    $('#ordersTab').hidden = tab.dataset.tab !== 'orders';
    $('#menuTab').hidden = tab.dataset.tab !== 'menu';
    return;
  }

  if (e.target.id === 'openBtn') {
    if (snapshot.open && !confirm('Close the shop? Customers will not be able to order.')) return;
    act('/api/admin/store', { open: !snapshot.open });
    return;
  }

  if (e.target.id === 'soundBtn') {
    sound = !sound;
    e.target.textContent = sound ? 'Sound on' : 'Sound off';
    if (sound) beep();
  }
});

// Returning in the same browser tab: reuse the PIN without asking again.
if (pin) enter().catch(logout);
