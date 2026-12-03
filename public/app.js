'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let data = null; // { config, open, categories }
let cart = load('cb_cart', []);
let details = load('cb_details', { name: '', phone: '', address: '', type: 'delivery', notes: '' });
let pin = null; // { lat, lng }
let pollTimer = null;

function load(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === 'object' ? value : fallback;
  } catch {
    return fallback;
  }
}
function persist() {
  try {
    localStorage.setItem('cb_cart', JSON.stringify(cart));
    localStorage.setItem('cb_details', JSON.stringify(details));
  } catch { /* private mode: keep going without persistence */ }
}

const cents = (n) => Math.round(Number(n) * 100);
const money = (c) => `${data.config.currencySymbol}${(c / 100).toFixed(2)}`;

function findItem(id) {
  for (const cat of data.categories) for (const item of cat.items) if (item.id === id) return item;
  return null;
}

function unitPrice(item, options) {
  let total = cents(item.price);
  for (const group of item.options || []) {
    for (const id of options[group.id] || []) {
      const choice = group.choices.find((c) => c.id === id);
      if (choice) total += cents(choice.price);
    }
  }
  return total;
}

function optionSummary(item, options) {
  const parts = [];
  for (const group of item.options || []) {
    const names = (options[group.id] || []).map((id) => group.choices.find((c) => c.id === id)?.name).filter(Boolean);
    if (names.length) parts.push(names.join(', '));
  }
  return parts.join(' · ');
}

const cartCount = () => cart.reduce((n, l) => n + l.qty, 0);
const cartSubtotal = () => cart.reduce((sum, l) => sum + unitPrice(findItem(l.id), l.options) * l.qty, 0);

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 1800);
}

async function request(path, options) {
  const res = await fetch(path, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
  return body;
}

// ---------- menu ----------

function renderMenu() {
  $('#tagline').textContent = data.config.tagline;
  const pill = $('#openPill');
  pill.hidden = false;
  pill.textContent = data.open ? 'Open now' : 'Closed';
  pill.className = `pill ${data.open ? 'open' : 'closed'}`;
  $('#closedBanner').hidden = data.open;
  $('#igLink').href = data.config.instagram;

  $('#cats').innerHTML = data.categories.map((c) => `<a href="#cat-${esc(c.id)}">${esc(c.name)}</a>`).join('');
  $('#menu').innerHTML = data.categories.map((cat) => `
    <section class="section" id="cat-${esc(cat.id)}">
      <h2>${esc(cat.name)}</h2>
      ${cat.items.map((item) => `
        <button type="button" class="item${item.soldOut ? ' soldout' : ''}" data-item="${esc(item.id)}" ${item.soldOut ? 'disabled' : ''}>
          <span class="item-name">${esc(item.name)}</span>
          <span class="item-price">${money(cents(item.price))}</span>
          <span class="item-desc">${esc(item.desc)}</span>
          <span class="item-add">${item.soldOut ? 'Sold out' : 'Add +'}</span>
        </button>`).join('')}
    </section>`).join('');
  renderCartBar();
}

function renderCartBar() {
  const bar = $('#cartBar');
  const count = cartCount();
  bar.hidden = count === 0 || !$('#orderView').hidden;
  if (count) bar.innerHTML = `<span>View order · ${count} item${count > 1 ? 's' : ''}</span><span>${money(cartSubtotal())}</span>`;
}

// ---------- item sheet ----------

function openItem(id) {
  const item = findItem(id);
  if (!item || item.soldOut) return;
  const dialog = $('#itemDialog');
  let qty = 1;

  const groups = (item.options || []).map((group) => {
    const single = group.min === 1 && group.max === 1;
    const hint = single ? 'Required · choose 1' : group.max === 1 ? 'Optional' : `${group.min ? `Choose ${group.min} to ${group.max}` : `Optional · up to ${group.max}`}`;
    return `
      <fieldset class="group" data-group="${esc(group.id)}">
        <legend>${esc(group.name)}<span class="hint">${hint}</span></legend>
        ${group.choices.map((c) => `
          <label class="choice">
            <input type="${single ? 'radio' : 'checkbox'}" name="g-${esc(group.id)}" value="${esc(c.id)}">
            <span>${esc(c.name)}</span>
            ${c.price ? `<span class="extra">+${money(cents(c.price))}</span>` : ''}
          </label>`).join('')}
      </fieldset>`;
  }).join('');

  dialog.innerHTML = `
    <form class="sheet-form" method="dialog">
      <div class="sheet-head">
        <h2 id="itemTitle">${esc(item.name)}</h2>
        <button type="button" class="close" data-close aria-label="Close">×</button>
      </div>
      <div class="sheet-body">
        <p class="sheet-desc">${esc(item.desc)}</p>
        ${groups}
        <label class="field"><span>Special request (optional)</span>
          <input type="text" name="note" maxlength="140" placeholder="e.g. no pickles">
        </label>
      </div>
      <div class="sheet-foot">
        <div class="row">
          <div class="qty">
            <button type="button" data-step="-1" aria-label="Less">−</button>
            <output>1</output>
            <button type="button" data-step="1" aria-label="More">+</button>
          </div>
          <button type="submit" class="btn grow" id="addBtn"></button>
        </div>
      </div>
    </form>`;

  const form = $('form', dialog);
  const selected = () => {
    const options = {};
    for (const group of item.options || []) {
      options[group.id] = [...form.querySelectorAll(`[name="g-${CSS.escape(group.id)}"]:checked`)].map((i) => i.value);
    }
    return options;
  };

  const refresh = () => {
    const options = selected();
    let valid = true;
    for (const group of item.options || []) {
      const count = options[group.id].length;
      if (count < group.min) valid = false;
      // Once a multi-choice group is full, lock the remaining boxes.
      if (group.max > 1) {
        for (const input of form.querySelectorAll(`[name="g-${CSS.escape(group.id)}"]`)) {
          input.disabled = !input.checked && count >= group.max;
          input.closest('.choice').classList.toggle('disabled', input.disabled);
        }
      }
    }
    $('output', form).textContent = qty;
    const btn = $('#addBtn', form);
    btn.disabled = !valid;
    btn.textContent = valid ? `Add to order · ${money(unitPrice(item, options) * qty)}` : 'Choose required options';
  };

  form.addEventListener('change', (e) => {
    // Optional pick-one groups behave like a radio that can be unticked.
    const group = (item.options || []).find((g) => `g-${g.id}` === e.target.name);
    if (group && group.max === 1 && e.target.type === 'checkbox' && e.target.checked) {
      for (const other of form.querySelectorAll(`[name="${CSS.escape(e.target.name)}"]`)) if (other !== e.target) other.checked = false;
    }
    refresh();
  });
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) dialog.close();
    const step = e.target.closest('[data-step]');
    if (step) {
      qty = Math.min(20, Math.max(1, qty + Number(step.dataset.step)));
      refresh();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    addToCart(item.id, selected(), form.elements.note.value.trim(), qty);
    dialog.close();
    toast(`${item.name} added`);
    if (openItem.returnToCart) openCart();
  });

  refresh();
  dialog.showModal();
}

function addToCart(id, options, note, qty) {
  const key = JSON.stringify([id, options, note]);
  const existing = cart.find((l) => l.key === key);
  if (existing) existing.qty = Math.min(20, existing.qty + qty);
  else cart.push({ key, id, options, note, qty });
  persist();
  renderCartBar();
}

// ---------- cart + checkout sheet ----------

function openCart() {
  openItem.returnToCart = false;
  const dialog = $('#cartDialog');
  renderCart();
  if (!dialog.open) dialog.showModal();
}

function renderCart(error = '') {
  const dialog = $('#cartDialog');
  const cfg = data.config;
  const subtotal = cartSubtotal();
  const fee = details.type === 'delivery' ? cents(cfg.deliveryFee) : 0;
  const inCart = new Set(cart.map((l) => l.id));
  const upsells = data.categories.flatMap((c) => c.items).filter((i) => i.upsell && !i.soldOut && !inCart.has(i.id));
  const scroll = $('.sheet-body', dialog)?.scrollTop || 0;

  const lines = cart.map((line, index) => {
    const item = findItem(line.id);
    const opts = [optionSummary(item, line.options), line.note && `“${line.note}”`].filter(Boolean).join(' · ');
    return `
      <div class="line">
        <span class="line-name">${esc(item.name)}</span>
        <span class="line-price">${money(unitPrice(item, line.options) * line.qty)}</span>
        ${opts ? `<span class="line-opts">${esc(opts)}</span>` : ''}
        <div class="qty">
          <button type="button" data-line="${index}" data-step="-1" aria-label="Less">−</button>
          <output>${line.qty}</output>
          <button type="button" data-line="${index}" data-step="1" aria-label="More">+</button>
        </div>
      </div>`;
  }).join('');

  const checkout = `
      ${upsells.length ? `
        <p class="sub">Add something?</p>
        <div class="upsells">
          ${upsells.map((i) => `<button type="button" class="upsell" data-upsell="${esc(i.id)}">${esc(i.name)}<small>+${money(cents(i.price))}</small></button>`).join('')}
        </div>` : ''}

      <p class="sub">How do you want it?</p>
      ${cfg.pickupEnabled ? `
        <div class="seg">
          <div><input type="radio" name="type" id="t-delivery" value="delivery" ${details.type === 'delivery' ? 'checked' : ''}><label for="t-delivery">Delivery</label></div>
          <div><input type="radio" name="type" id="t-pickup" value="pickup" ${details.type === 'pickup' ? 'checked' : ''}><label for="t-pickup">Pickup</label></div>
        </div>` : ''}

      <label class="field"><span>Name</span>
        <input type="text" name="name" required minlength="2" maxlength="60" autocomplete="name" value="${esc(details.name)}">
      </label>
      <label class="field"><span>Phone (WhatsApp)</span>
        <input type="tel" name="phone" required maxlength="24" autocomplete="tel" inputmode="tel" value="${esc(details.phone)}">
      </label>
      ${details.type === 'delivery' ? `
        <label class="field"><span>Delivery address</span>
          <textarea name="address" required minlength="5" maxlength="300" autocomplete="street-address" placeholder="Area, street, building, floor">${esc(details.address)}</textarea>
        </label>
        <button type="button" class="btn ghost pin-btn" data-pin>${pin ? 'Update my location pin' : 'Pin my location (helps the driver)'}</button>
        ${pin ? '<p class="note ok">Location pinned ✓</p>' : ''}` : ''}
      <label class="field"><span>Notes for the kitchen (optional)</span>
        <textarea name="notes" maxlength="300">${esc(details.notes)}</textarea>
      </label>`;

  dialog.innerHTML = `
    <form class="sheet-form" novalidate>
      <div class="sheet-head">
        <h2 id="cartTitle">Your order</h2>
        <button type="button" class="close" data-close aria-label="Close">×</button>
      </div>
      <div class="sheet-body">
        ${cart.length ? lines + checkout : '<p class="empty">Your order is empty.</p>'}
      </div>
      ${cart.length ? `
      <div class="sheet-foot">
        ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
        <div class="totals">
          ${fee ? `<div><span>Subtotal</span><span>${money(subtotal)}</span></div><div><span>Delivery</span><span>${money(fee)}</span></div>` : ''}
          <div class="grand"><span>Total · cash on ${details.type === 'delivery' ? 'delivery' : 'pickup'}</span><span>${money(subtotal + fee)}</span></div>
        </div>
        ${details.type === 'delivery' && !fee && cfg.deliveryFeeNote ? `<p class="note">${esc(cfg.deliveryFeeNote)}</p><p></p>` : ''}
        <button type="submit" class="btn" ${data.open ? '' : 'disabled'}>${data.open ? 'Place order' : 'We are closed right now'}</button>
      </div>` : ''}
    </form>`;
  $('.sheet-body', dialog).scrollTop = scroll;
}

function readDetails() {
  const form = $('#cartDialog form');
  if (!form || !form.elements.name) return;
  details.name = form.elements.name.value.trim();
  details.phone = form.elements.phone.value.trim();
  details.notes = form.elements.notes.value.trim();
  if (form.elements.address) details.address = form.elements.address.value.trim();
  if (form.elements.type) details.type = form.elements.type.value || 'delivery';
  persist();
}

function initCartDialog() {
  const dialog = $('#cartDialog');

  dialog.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { readDetails(); dialog.close(); return; }

    const step = e.target.closest('[data-line]');
    if (step) {
      readDetails();
      const line = cart[Number(step.dataset.line)];
      line.qty += Number(step.dataset.step);
      if (line.qty < 1) cart = cart.filter((l) => l !== line);
      if (line.qty > 20) line.qty = 20;
      persist();
      renderCart();
      renderCartBar();
      return;
    }

    const upsell = e.target.closest('[data-upsell]');
    if (upsell) {
      readDetails();
      const item = findItem(upsell.dataset.upsell);
      if (item.options?.length) {
        dialog.close();
        openItem(item.id);
        openItem.returnToCart = true;
      } else {
        addToCart(item.id, {}, '', 1);
        renderCart();
      }
      return;
    }

    if (e.target.closest('[data-pin]')) {
      readDetails();
      if (!navigator.geolocation) return renderCart('Your browser cannot share a location. Please write a detailed address instead.');
      navigator.geolocation.getCurrentPosition(
        (pos) => { pin = { lat: pos.coords.latitude, lng: pos.coords.longitude }; renderCart(); },
        () => renderCart('We could not get your location. Please write a detailed address instead.'),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  });

  dialog.addEventListener('change', (e) => {
    if (e.target.name === 'type') { readDetails(); renderCart(); }
  });

  dialog.addEventListener('submit', async (e) => {
    e.preventDefault();
    readDetails();
    const form = e.target;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const button = $('button[type="submit"]', form);
    button.disabled = true;
    button.textContent = 'Sending your order…';
    try {
      const order = await request('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map(({ id, qty, options, note }) => ({ id, qty, options, note })),
          type: details.type,
          customer: { name: details.name, phone: details.phone },
          address: details.address,
          location: details.type === 'delivery' ? pin : null,
          notes: details.notes,
        }),
      });
      cart = [];
      details.notes = '';
      persist();
      dialog.close();
      location.hash = `order=${order.token}`;
    } catch (err) {
      // The menu may have changed (sold out, closed): refresh it so the page matches.
      try { data = await request('/api/menu'); renderMenu(); } catch { /* keep old menu */ }
      cart = cart.filter((l) => !findItem(l.id)?.soldOut);
      persist();
      renderCart(err.message);
      renderCartBar();
    }
  });
}

// ---------- order status ----------

const STEPS = {
  delivery: [['new', 'Order received'], ['preparing', 'Preparing your food'], ['out_for_delivery', 'Out for delivery'], ['completed', 'Delivered']],
  pickup: [['new', 'Order received'], ['preparing', 'Preparing your food'], ['ready', 'Ready for pickup'], ['completed', 'Picked up']],
};

function renderOrder(order) {
  const steps = STEPS[order.type];
  let current = steps.findIndex(([key]) => key === order.status);
  // "ready" on a delivery order means it is waiting for the driver.
  if (current === -1 && order.status === 'ready') current = 1;
  const cancelled = order.status === 'cancelled';
  const finished = order.status === 'completed';

  $('#orderView').innerHTML = `
    <section class="section">
      <h2>${cancelled ? 'Order cancelled' : finished ? 'Enjoy!' : 'Thank you!'}</h2>
      <p class="order-num">Order #${order.number}</p>
      ${cancelled
        ? '<p class="order-lead">This order was cancelled. Message us if you think this is a mistake.</p>'
        : `<p class="order-lead">${order.whatsappUrl && order.status === 'new'
            ? 'We received your order. Send it to us on WhatsApp so we can confirm it with you.'
            : 'We received your order. This page updates as the kitchen works on it.'}</p>
          <ol class="steps">
            ${steps.map(([, label], i) => `<li class="${i < current || finished ? 'done' : i === current ? 'now' : ''}">${label}</li>`).join('')}
          </ol>`}
      ${order.whatsappUrl && !cancelled && !finished ? `<a class="btn wa" href="${esc(order.whatsappUrl)}" target="_blank" rel="noopener">${order.status === 'new' ? 'Confirm on WhatsApp' : 'Message us on WhatsApp'}</a>` : ''}
    </section>
    <section class="section">
      <h2>Your order</h2>
      ${order.lines.map((l) => `
        <div class="line">
          <span class="line-name">${l.qty}× ${esc(l.name)}</span>
          <span class="line-price">${money(l.unit * l.qty)}</span>
          ${l.options.length || l.note ? `<span class="line-opts">${esc([...l.options.map((o) => o.choices.join(', ')), l.note && `“${l.note}”`].filter(Boolean).join(' · '))}</span>` : ''}
        </div>`).join('')}
      <div class="totals">
        ${order.deliveryFee ? `<div><span>Delivery</span><span>${money(order.deliveryFee)}</span></div>` : ''}
        <div class="grand"><span>Total · cash</span><span>${money(order.total)}</span></div>
      </div>
      <a class="btn ghost" href="#">Back to the menu</a>
    </section>`;
}

async function showOrder(token) {
  clearInterval(pollTimer);
  $('#menuView').hidden = true;
  $('#cats').hidden = true;
  $('#orderView').hidden = false;
  renderCartBar();
  window.scrollTo(0, 0);

  const refresh = async () => {
    try {
      const order = await request(`/api/orders/${encodeURIComponent(token)}`);
      renderOrder(order);
      if (order.status === 'completed' || order.status === 'cancelled') clearInterval(pollTimer);
    } catch (err) {
      if (!$('#orderView').innerHTML) {
        $('#orderView').innerHTML = `<section class="section"><h2>Order not found</h2><p class="order-lead">${esc(err.message)}</p><a class="btn ghost" href="#">Back to the menu</a></section>`;
        clearInterval(pollTimer);
      }
    }
  };
  $('#orderView').innerHTML = '';
  await refresh();
  pollTimer = setInterval(refresh, 10000);
}

function route() {
  const match = location.hash.match(/^#order=([0-9a-f]{32})$/);
  if (match) return showOrder(match[1]);
  clearInterval(pollTimer);
  $('#orderView').hidden = true;
  $('#menuView').hidden = false;
  $('#cats').hidden = false;
  renderCartBar();
}

// ---------- start ----------

async function start() {
  try {
    data = await request('/api/menu');
  } catch {
    $('#menu').innerHTML = '<p class="loading">We could not load the menu. Please refresh the page.</p>';
    return;
  }
  // Drop saved cart lines for items that no longer exist or are sold out.
  cart = cart.filter((l) => { const item = findItem(l.id); return item && !item.soldOut; });
  if (!data.config.pickupEnabled) details.type = 'delivery';
  renderMenu();
  initCartDialog();

  $('#menu').addEventListener('click', (e) => {
    const button = e.target.closest('[data-item]');
    if (button) { openItem.returnToCart = false; openItem(button.dataset.item); }
  });
  $('#cartBar').addEventListener('click', openCart);
  window.addEventListener('hashchange', route);
  route();
}

start();
