// Addadi: checks a private generator bill against the official monthly tariff.
// Everything runs in the browser. Bills are kept on the device only.

import { h, s, icon } from './dom.js';
import { store } from './store.js';
import { LANGS, createTranslator, monthLabel, monthShort, dateLabel } from './i18n.js';
import * as calc from './calc.js';

// The public address of the app, used in shared messages. Leave empty to use
// the address the app is opened from.
const APP_URL = '';

// Shown inside another page, as in a preview frame? Then the address is not
// one to share, and the host page decides how links to other sites open.
const EMBEDDED = window.self !== window.top;
const NEW_TAB = EMBEDDED ? {} : { target: '_blank', rel: 'noopener' };

const TABS = ['check', 'history', 'tariffs', 'rights'];
const TAB_ICONS = { check: 'gauge', history: 'receipt', tariffs: 'chart', rights: 'shield' };
const QUICK_AMPS = [5, 10, 15, 20];
const MORE_AMPS = [25, 30, 35, 40, 45, 50, 55, 60];
const DRAFT_TTL_MS = 12 * 60 * 60 * 1000;

const DEFAULT_FORM = {
  month: '',
  area: 'city',
  amps: 10,
  mode: 'kwh',
  kwh: '',
  prev: '',
  curr: '',
  vat: false,
  charged: '',
  chargedCur: 'LBP',
};

const state = {
  lang: 'ar',
  tab: 'check',
  data: null,
  loadError: false,
  form: { ...DEFAULT_FORM },
  history: [],
  operatorOpen: false,
  confirmDelete: null,
  prevFilledFrom: null,
};

let t = createTranslator(state.lang);
let ui = {}; // nodes of the check screen that change while the person types

const root = document.getElementById('app');
const toastEl = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
let toastTimer = 0;

const fmt = calc.formatInt;
const qty = calc.formatQty;

// ---------- small helpers ----------

/** A number that must keep its left-to-right order inside Arabic text. */
function ltr(text, className) {
  return h('bdi', { dir: 'ltr', class: className || null }, text);
}

/** A dollar amount shown on its own. Used inside ltr(), so it reads the same in both languages. */
function usdText(amount) {
  return `$${calc.formatUsd(amount)}`;
}

function month(key) {
  return monthLabel(key, state.lang);
}

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), 3200);
}

function appUrl() {
  if (APP_URL) return APP_URL;
  if (EMBEDDED) return '';
  if (!/^https?:$/.test(window.location.protocol)) return '';
  return window.location.origin + window.location.pathname;
}

function waLink(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function legacyCopy(text) {
  const area = h('textarea', { class: 'sr-only', readonly: true });
  area.value = text;
  document.body.appendChild(area);
  area.select();
  let done = false;
  try {
    done = document.execCommand('copy');
  } catch (_) {
    done = false;
  }
  area.remove();
  return done;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(t('toast.copied'));
  } catch (_) {
    showToast(t(legacyCopy(text) ? 'toast.copied' : 'toast.copyFailed'));
  }
}

// ---------- saved state ----------

function text(value) {
  return typeof value === 'string' ? value : '';
}

function isValidEntry(e) {
  return (
    e != null &&
    typeof e === 'object' &&
    typeof e.id === 'string' &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(e.month) &&
    Number.isFinite(e.kwh) &&
    e.kwh >= 0 &&
    Number.isFinite(e.amps) &&
    e.amps > 0 &&
    (e.area === 'city' || e.area === 'extended')
  );
}

function loadSavedState() {
  const savedLang = store.get('lang', null);
  if (LANGS.includes(savedLang)) {
    state.lang = savedLang;
  } else {
    const browser = String(navigator.language || 'ar').toLowerCase();
    state.lang = browser.startsWith('ar') ? 'ar' : 'en';
  }

  const history = store.get('history', []);
  state.history = Array.isArray(history) ? history.filter(isValidEntry) : [];

  const saved = store.get('form', null);
  if (saved && typeof saved === 'object') {
    // Subscription details are kept for good. What was typed for one bill is
    // kept for a few hours only, so next month starts with empty fields.
    const profile = { vat: saved.vat === true };
    if (saved.area === 'city' || saved.area === 'extended') profile.area = saved.area;
    if (QUICK_AMPS.includes(saved.amps) || MORE_AMPS.includes(saved.amps)) profile.amps = saved.amps;
    if (saved.mode === 'kwh' || saved.mode === 'readings') profile.mode = saved.mode;
    if (saved.chargedCur === 'LBP' || saved.chargedCur === 'USD') profile.chargedCur = saved.chargedCur;
    const fresh = typeof saved.at === 'number' && Date.now() - saved.at < DRAFT_TTL_MS;
    const draft = fresh
      ? { month: text(saved.month), kwh: text(saved.kwh), prev: text(saved.prev), curr: text(saved.curr), charged: text(saved.charged) }
      : {};
    state.form = { ...DEFAULT_FORM, ...profile, ...draft };
  }
}

function persistForm() {
  store.set('form', { ...state.form, at: Date.now() });
}

function applyLang() {
  t = createTranslator(state.lang);
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('docTitle');
}

function toggleLang() {
  state.lang = state.lang === 'ar' ? 'en' : 'ar';
  store.set('lang', state.lang);
  applyLang();
  render();
}

// ---------- the calculation for what is in the form ----------

function derive() {
  const f = state.form;
  const tariff = calc.findTariff(state.data, f.month) || calc.latestTariff(state.data);
  const vatRate = calc.vatRateFor(state.data, tariff);

  let kwh = NaN;
  let usageError = false;
  if (f.mode === 'kwh') {
    kwh = calc.parseNumber(f.kwh, 'qty');
  } else {
    const prev = calc.parseNumber(f.prev, 'qty');
    const curr = calc.parseNumber(f.curr, 'qty');
    if (Number.isFinite(prev) && Number.isFinite(curr)) {
      if (curr < prev) usageError = true;
      else kwh = curr - prev;
    }
  }
  const hasKwh = Number.isFinite(kwh) && kwh >= 0;

  const bill = calc.officialBill(tariff, {
    amps: f.amps,
    kwh: hasKwh ? kwh : 0,
    area: f.area,
    vat: f.vat,
    vatRate,
  });

  let chargedLbp = NaN;
  let chargedUsd = NaN;
  const typed = calc.parseNumber(f.charged, f.chargedCur === 'USD' ? 'usd' : 'lbp');
  if (Number.isFinite(typed) && typed > 0) {
    if (f.chargedCur === 'USD') {
      chargedUsd = typed;
      chargedLbp = calc.usdToLbp(typed, tariff.usdRate);
    } else {
      chargedLbp = typed;
    }
  }
  const hasCharged = Number.isFinite(chargedLbp);
  const comparison = hasKwh && hasCharged ? calc.compareBill(bill.total, chargedLbp) : null;

  return { tariff, vatRate, kwh, hasKwh, usageError, bill, chargedLbp, chargedUsd, hasCharged, comparison };
}

/** Fill the previous reading from last month's saved bill, if there is one. */
function autofillPreviousReading() {
  const f = state.form;
  // A reading that is already there stays as it is, with its note if it has one.
  if (f.mode !== 'readings' || f.prev !== '') return;
  state.prevFilledFrom = null;
  const before = calc.previousMonth(f.month);
  const entry = state.history.find((e) => e.month === before && Number.isFinite(e.curr));
  if (!entry) return;
  f.prev = qty(entry.curr).replace(/,/g, '');
  state.prevFilledFrom = before;
}

// ---------- the meter: digits that roll like a mechanical counter ----------

function createMeter() {
  const el = h('span', { class: 'meter', dir: 'ltr', 'aria-hidden': 'true' });
  const cells = []; // cells[0] is the units digit

  function makeCell() {
    const strip = h(
      'span',
      { class: 'meter-strip' },
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => h('span', null, String(n))),
    );
    return { cell: h('span', { class: 'meter-cell' }, strip), strip };
  }

  function set(value) {
    const digits = String(Math.max(0, Math.round(value)));
    while (cells.length < digits.length) {
      const index = cells.length;
      if (index > 0 && index % 3 === 0) el.prepend(h('span', { class: 'meter-sep' }, ','));
      const made = makeCell();
      el.prepend(made.cell);
      cells.push(made);
    }
    while (cells.length > digits.length) {
      cells.pop().cell.remove();
      if (cells.length > 0 && cells.length % 3 === 0) el.firstChild.remove();
    }
    // How much room the amount needs, in digits: a separator takes about a third of one.
    el.style.setProperty('--len', String(digits.length + Math.floor((digits.length - 1) / 3) * 0.35));
    // Reading a layout value here makes new cells start at 0, so they roll
    // into place instead of appearing already set.
    void el.offsetWidth;
    cells.forEach((item, i) => {
      const digit = Number(digits[digits.length - 1 - i]);
      item.strip.style.transform = `translateY(${-digit * 10}%)`;
    });
  }

  return { el, set };
}

const meter = createMeter();

// ---------- shell ----------

function renderHeader() {
  return h(
    'header',
    { class: 'topbar' },
    h(
      'a',
      { class: 'brand', href: '#check', id: 'brand' },
      h('span', { class: 'brand-mark' }, icon('gauge')),
      h('span', { class: 'brand-text' }, h('span', { class: 'brand-name' }, t('brand')), h('span', { class: 'brand-sub' }, t('brandSub'))),
    ),
    h(
      'button',
      {
        class: 'lang-btn',
        id: 'lang-toggle',
        type: 'button',
        lang: state.lang === 'ar' ? 'en' : 'ar',
        'aria-label': t('switchLangLabel'),
        onClick: toggleLang,
      },
      t('switchLang'),
    ),
  );
}

function renderNav() {
  return h(
    'nav',
    { class: 'tabs', 'aria-label': t('navLabel') },
    h(
      'div',
      { class: 'tabs-inner' },
      TABS.map((tab) =>
        h(
          'a',
          { class: 'tab', href: `#${tab}`, id: `tab-${tab}`, 'aria-current': state.tab === tab ? 'page' : null },
          icon(TAB_ICONS[tab]),
          h('span', null, t(`nav.${tab}`)),
        ),
      ),
    ),
  );
}

function renderMain() {
  let screen;
  if (state.loadError) screen = renderLoadError();
  else if (!state.data) screen = h('section', { class: 'screen' }, h('p', { class: 'loading' }, t('loading')));
  else if (state.tab === 'history') screen = renderHistory();
  else if (state.tab === 'tariffs') screen = renderTariffs();
  else if (state.tab === 'rights') screen = renderRights();
  else screen = renderCheck();
  const wide = state.tab === 'check' && state.data && !state.loadError;
  return h('main', { class: `main${wide ? ' main-wide' : ''}`, id: 'main' }, screen);
}

function renderLoadError() {
  return h(
    'section',
    { class: 'screen' },
    h(
      'div',
      { class: 'empty' },
      h('h1', null, t('loadErrorTitle')),
      h('p', null, t('loadErrorBody')),
      h('button', { class: 'btn btn-primary', id: 'btn-retry', type: 'button', onClick: loadData }, t('retry')),
    ),
  );
}

function render() {
  const active = document.activeElement;
  const focusId = active && active !== document.body ? active.id : '';
  const y = window.scrollY;
  ui = {};
  openReadout = null;
  root.replaceChildren(renderHeader(), renderNav(), renderMain());
  if (state.tab === 'check' && state.data && !state.loadError) refreshResult();
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el && el !== document.activeElement) el.focus({ preventScroll: true });
  }
  if (window.scrollY !== y) window.scrollTo(0, y);
}

function go(tab) {
  if (window.location.hash === `#${tab}`) {
    state.tab = tab;
    render();
  } else {
    window.location.hash = tab;
  }
}

function tabFromHash() {
  const name = window.location.hash.replace(/^#/, '');
  return TABS.includes(name) ? name : 'check';
}

// ---------- check screen ----------

function renderCheck() {
  const d = derive();

  ui.plateMonth = h('span', { class: 'plate-month' });
  ui.plateSpoken = h('p', { class: 'sr-only', id: 'official-total', 'aria-live': 'polite' });
  ui.plateSub = h('p', { class: 'plate-sub' });
  ui.outcome = h('div', { class: 'outcome', id: 'outcome' });

  const plate = h(
    'div',
    { class: 'plate-wrap' },
    h(
      'div',
      { class: 'plate', id: 'plate' },
      h('div', { class: 'plate-head' }, h('span', { class: 'plate-label' }, t('plate.label')), ui.plateMonth),
      h('div', { class: 'plate-read' }, meter.el, h('span', { class: 'plate-unit' }, t('unit.lbp'))),
      ui.plateSpoken,
      ui.plateSub,
    ),
  );

  const form = h(
    'form',
    { class: 'card form', id: 'bill-form', novalidate: true, onSubmit: (e) => e.preventDefault() },
    fieldMonth(d.tariff),
    fieldArea(d.tariff),
    fieldAmps(),
    fieldUsage(),
    fieldVat(d.vatRate),
    fieldCharged(d.tariff),
  );

  return h(
    'section',
    { class: 'screen screen-check' },
    h('div', { class: 'intro' }, h('h1', { tabindex: -1 }, t('check.title')), h('p', { class: 'lead' }, t('check.lead'))),
    h('div', { class: 'check-grid' }, plate, form, ui.outcome),
  );
}

function fieldMonth(tariff) {
  const select = h(
    'select',
    {
      id: 'f-month',
      class: 'input',
      onChange: (e) => {
        state.form.month = e.target.value;
        if (state.prevFilledFrom) state.form.prev = '';
        autofillPreviousReading();
        persistForm();
        render();
      },
    },
    calc.sortedMonths(state.data).map((m) => h('option', { value: m.month }, month(m.month))),
  );
  select.value = tariff.month;
  return h(
    'div',
    { class: 'field' },
    h('label', { class: 'label', for: 'f-month' }, t('field.month')),
    select,
    h('p', { class: 'help' }, t('field.monthHelp', { month: month(tariff.month), rate: fmt(tariff.kwhCity) })),
    calc.isStale(state.data)
      ? h(
          'p',
          { class: 'help is-strong', id: 'stale-note' },
          t('field.stale', { month: month(calc.latestTariff(state.data).month) }),
          ' ',
          h('a', { href: state.data.ministryUrl, ...NEW_TAB }, t('field.staleLink'), icon('external')),
        )
      : null,
  );
}

// The second line under an area option. The plain "City" of the wording the
// ministry has used since September 2026 needs none.
const AREA_DETAIL = {
  network: { city: null, extended: 'area.network.extendedDetail' },
  density: { city: 'area.density.cityDetail', extended: 'area.density.extendedDetail' },
};

function fieldArea(tariff) {
  // The ministry reworded the two areas in September 2026; each month shows
  // the wording of its own statement.
  const rule = tariff.areaRule === 'density' ? 'density' : 'network';
  const option = (value, note, rate) => {
    const detail = AREA_DETAIL[rule][value];
    return h(
      'label',
      { class: 'choice' },
      h('input', {
        type: 'radio',
        name: 'area',
        id: `f-area-${value}`,
        value,
        checked: state.form.area === value,
        onChange: () => {
          state.form.area = value;
          persistForm();
          refreshResult();
        },
      }),
      h(
        'span',
        { class: 'choice-body' },
        h('span', { class: 'choice-title' }, t(`area.${rule}.${value}`)),
        detail ? h('span', { class: 'choice-detail' }, t(detail)) : null,
        h('span', { class: 'choice-note' }, note, ' · ', ltr(fmt(rate))),
      ),
    );
  };
  return h(
    'div',
    { class: 'field', role: 'radiogroup', 'aria-labelledby': 'l-area' },
    h('span', { class: 'label', id: 'l-area' }, t('field.area')),
    h(
      'div',
      { class: 'choices' },
      option('city', t('area.cityNote'), tariff.kwhCity),
      option('extended', t('area.extendedNote'), tariff.kwhExtended),
    ),
    h('p', { class: 'help' }, t('area.help', { month: month(tariff.month) })),
  );
}

function fieldAmps() {
  const isQuick = QUICK_AMPS.includes(state.form.amps);
  const setAmps = (n) => {
    state.form.amps = n;
    persistForm();
    render();
  };
  const more = h(
    'select',
    {
      id: 'f-amps-more',
      class: `segment-select${isQuick ? '' : ' is-active'}`,
      'aria-label': t('amps.moreLabel'),
      onChange: (e) => {
        const n = Number(e.target.value);
        if (n) setAmps(n);
      },
    },
    h('option', { value: '' }, t('amps.more')),
    MORE_AMPS.map((n) => h('option', { value: n }, t('amps.option', { n }))),
  );
  more.value = isQuick ? '' : String(state.form.amps);
  return h(
    'div',
    { class: 'field', role: 'group', 'aria-labelledby': 'l-amps' },
    h('span', { class: 'label', id: 'l-amps' }, t('field.amps')),
    h(
      'div',
      { class: 'segments' },
      QUICK_AMPS.map((n) =>
        h(
          'label',
          { class: 'segment' },
          h('input', {
            type: 'radio',
            name: 'amps',
            id: `f-amps-${n}`,
            value: n,
            checked: state.form.amps === n,
            onChange: () => setAmps(n),
          }),
          h('span', { class: 'segment-body' }, h('b', null, String(n)), h('small', null, t('unit.amp'))),
        ),
      ),
      more,
    ),
  );
}

function numberInput(id, key, { unit, placeholder }) {
  const input = h('input', {
    id,
    class: 'input num',
    type: 'text',
    inputmode: 'decimal',
    autocomplete: 'off',
    maxlength: 9,
    dir: 'ltr',
    placeholder: placeholder || '0',
    value: state.form[key],
    onInput: (e) => {
      state.form[key] = e.target.value;
      if (key === 'prev') state.prevFilledFrom = null;
      persistForm();
      refreshResult();
    },
  });
  return unit ? h('div', { class: 'input-unit' }, input, h('span', { class: 'unit' }, unit)) : input;
}

function fieldUsage() {
  const f = state.form;
  const modeOption = (value, label) =>
    h(
      'label',
      { class: 'toggle-opt' },
      h('input', {
        type: 'radio',
        name: 'mode',
        id: `f-mode-${value}`,
        value,
        checked: f.mode === value,
        onChange: () => {
          f.mode = value;
          autofillPreviousReading();
          persistForm();
          render();
        },
      }),
      h('span', null, label),
    );

  ui.usageNote = h('p', { class: 'help', id: 'usage-note' });

  const inputs =
    f.mode === 'kwh'
      ? h(
          'div',
          { class: 'subfield' },
          h('label', { class: 'sublabel', for: 'f-kwh' }, t('usage.kwh')),
          numberInput('f-kwh', 'kwh', { unit: t('unit.kwh') }),
        )
      : h(
          'div',
          { class: 'pair' },
          h('div', { class: 'subfield' }, h('label', { class: 'sublabel', for: 'f-prev' }, t('usage.prev')), numberInput('f-prev', 'prev', {})),
          h('div', { class: 'subfield' }, h('label', { class: 'sublabel', for: 'f-curr' }, t('usage.curr')), numberInput('f-curr', 'curr', {})),
        );

  return h(
    'div',
    { class: 'field', role: 'group', 'aria-labelledby': 'l-usage' },
    h('span', { class: 'label', id: 'l-usage' }, t('field.usage')),
    h('div', { class: 'toggle toggle-wide', role: 'group', 'aria-label': t('usage.modeLabel') }, modeOption('kwh', t('usage.modeKwh')), modeOption('readings', t('usage.modeReadings'))),
    inputs,
    f.mode === 'readings' && state.prevFilledFrom ? h('p', { class: 'help' }, t('usage.prevFilled', { month: month(state.prevFilledFrom) })) : null,
    ui.usageNote,
  );
}

function fieldVat(vatRate) {
  return h(
    'div',
    { class: 'field' },
    h(
      'label',
      { class: 'check' },
      h('input', {
        type: 'checkbox',
        id: 'f-vat',
        checked: state.form.vat,
        onChange: (e) => {
          state.form.vat = e.target.checked;
          persistForm();
          refreshResult();
        },
      }),
      h('span', null, t('field.vat', { pct: calc.formatPercent(vatRate) })),
    ),
    h('p', { class: 'help' }, t('vat.help')),
  );
}

function fieldCharged(tariff) {
  const f = state.form;
  const isUsd = f.chargedCur === 'USD';
  const onInput = (e) => {
    let value = e.target.value;
    if (!isUsd) {
      // Pounds are whole numbers: keep the digits and group them as typed.
      const digits = calc.normalizeDigits(value).replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12);
      value = digits ? fmt(Number(digits)) : '';
      e.target.value = value;
    }
    f.charged = value;
    persistForm();
    refreshResult();
  };
  const currency = (code) =>
    h(
      'label',
      { class: 'toggle-opt' },
      h('input', {
        type: 'radio',
        name: 'currency',
        id: `f-cur-${code}`,
        value: code,
        checked: f.chargedCur === code,
        onChange: () => {
          f.chargedCur = code;
          const typed = calc.parseNumber(f.charged, code === 'USD' ? 'usd' : 'lbp');
          if (code === 'LBP') f.charged = Number.isFinite(typed) && typed > 0 ? fmt(typed) : '';
          else f.charged = f.charged.replace(/,/g, '');
          persistForm();
          render();
        },
      }),
      h('span', null, t(code === 'LBP' ? 'charged.lbp' : 'charged.usd')),
    );
  return h(
    'div',
    { class: 'field' },
    h('label', { class: 'label', for: 'f-charged' }, t('field.charged'), ' ', h('span', { class: 'optional' }, t('charged.optional'))),
    h(
      'div',
      { class: 'input-row' },
      h('input', {
        id: 'f-charged',
        class: 'input num',
        type: 'text',
        inputmode: isUsd ? 'decimal' : 'numeric',
        autocomplete: 'off',
        dir: 'ltr',
        placeholder: isUsd ? '0.00' : '0',
        value: f.charged,
        onInput,
      }),
      h('div', { class: 'toggle', role: 'group', 'aria-label': t('charged.currency') }, currency('LBP'), currency('USD')),
    ),
    h('p', { class: 'help' }, isUsd ? t('charged.usdHelp', { rate: fmt(tariff.usdRate) }) : t('charged.help')),
  );
}

/** Update the meter, the verdict and the breakdown from what is in the form. */
function refreshResult() {
  if (!ui.outcome) return;
  const d = derive();
  const f = state.form;
  const monthName = month(d.tariff.month);

  meter.set(d.bill.total);
  ui.plateMonth.textContent = monthName;
  ui.plateSpoken.textContent = t('plate.spoken', { month: monthName, total: fmt(d.bill.total) });
  ui.plateSub.textContent = d.hasKwh
    ? t('plate.summary', { usd: calc.formatUsd(calc.lbpToUsd(d.bill.total, d.tariff.usdRate)), amps: f.amps, kwh: qty(d.kwh) })
    : t('plate.fixedOnly');

  if (ui.usageNote) {
    if (d.usageError) {
      ui.usageNote.textContent = t('usage.errOrder');
      ui.usageNote.className = 'help is-error';
    } else if (f.mode === 'readings' && d.hasKwh) {
      ui.usageNote.textContent = t('usage.fromReadings', { kwh: qty(d.kwh) });
      ui.usageNote.className = 'help is-strong';
    } else {
      ui.usageNote.textContent = '';
      ui.usageNote.className = 'help';
    }
  }

  const active = document.activeElement;
  const focusId = active && ui.outcome.contains(active) ? active.id : '';
  ui.outcome.replaceChildren(...renderOutcome(d));
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) el.focus({ preventScroll: true });
  }
}

function renderOutcome(d) {
  const parts = [];
  if (d.comparison) parts.push(renderVerdict(d));
  else if (!d.hasKwh && d.hasCharged && !d.usageError) parts.push(renderFlat(d));
  parts.push(renderReceipt(d));
  parts.push(renderActions(d));
  if (state.operatorOpen && d.hasKwh) parts.push(renderOperator(d));
  parts.push(h('p', { class: 'disclaimer' }, t('disclaimer')));
  return parts;
}

function renderVerdict(d) {
  const { status, diff, ratio } = d.comparison;
  const abs = Math.abs(diff);
  const pct = calc.formatPercent(ratio);
  const usd = calc.formatUsd(calc.lbpToUsd(abs, d.tariff.usdRate));

  const lines = [];
  if (status === 'ok') {
    lines.push(h('p', null, abs === 0 ? t('verdict.okExact') : t('verdict.okBody', { diff: fmt(abs), pct })));
  } else {
    lines.push(h('p', { class: 'verdict-stat' }, ltr(`${status === 'over' ? '+' : '−'}${fmt(abs)}`), ' ', t('unit.lbp')));
    lines.push(h('p', null, t(status === 'over' ? 'verdict.overBody' : 'verdict.underBody', { pct, usd })));
  }
  if (status !== 'ok' && d.kwh > 0) {
    const paid = calc.effectiveKwhPrice(d.tariff, {
      amps: state.form.amps,
      kwh: d.kwh,
      vat: state.form.vat,
      vatRate: d.vatRate,
      chargedLbp: d.chargedLbp,
    });
    if (paid > 0) lines.push(h('p', { class: 'verdict-note' }, t('verdict.effective', { paid: fmt(paid), official: fmt(d.bill.rate) })));
  }
  if (Number.isFinite(d.chargedUsd)) {
    lines.push(
      h('p', { class: 'verdict-note' }, t('verdict.chargedUsdNote', { usd: calc.formatUsd(d.chargedUsd), lbp: fmt(d.chargedLbp), rate: fmt(d.tariff.usdRate) })),
    );
  }

  const titles = { ok: 'verdict.okTitle', over: 'verdict.overTitle', under: 'verdict.underTitle' };
  return h(
    'section',
    { class: `verdict verdict-${status}`, id: 'verdict', 'data-status': status, role: 'status' },
    icon(status),
    h('div', { class: 'verdict-text' }, h('h2', null, t(titles[status])), lines),
  );
}

function renderFlat(d) {
  const kwh = calc.impliedKwh(d.tariff, {
    amps: state.form.amps,
    area: state.form.area,
    vat: state.form.vat,
    vatRate: d.vatRate,
    chargedLbp: d.chargedLbp,
  });
  return h(
    'section',
    { class: 'verdict verdict-info', id: 'flat', role: 'status' },
    icon('info'),
    h(
      'div',
      { class: 'verdict-text' },
      h('h2', null, t('flat.title')),
      h('p', null, kwh > 0 ? t('flat.body', { kwh: fmt(kwh) }) : t('flat.belowFixed')),
      h('p', { class: 'verdict-note' }, t('flat.meter')),
    ),
  );
}

function renderReceipt(d) {
  const f = state.form;
  const row = (label, detail, value, className) =>
    h(
      'div',
      { class: `receipt-row${className ? ` ${className}` : ''}` },
      h('span', { class: 'receipt-label' }, label, detail ? h('small', null, detail) : null),
      h('span', { class: 'receipt-dots', 'aria-hidden': 'true' }),
      ltr(value, 'receipt-value'),
    );

  const rows = [row(t('receipt.fixed', { amps: f.amps }), null, fmt(d.bill.fixed))];
  if (d.hasKwh) rows.push(row(t('receipt.energy'), t('receipt.energyDetail', { kwh: qty(d.kwh), rate: fmt(d.bill.rate) }), fmt(d.bill.energy)));
  if (f.vat) rows.push(row(t('receipt.vat', { pct: calc.formatPercent(d.vatRate) }), null, fmt(d.bill.vat)));

  return h(
    'section',
    { class: 'receipt', id: 'receipt' },
    h('h2', null, t('receipt.title')),
    rows,
    h(
      'div',
      { class: 'receipt-row receipt-total' },
      h('span', { class: 'receipt-label' }, t('receipt.total')),
      h('span', { class: 'receipt-dots', 'aria-hidden': 'true' }),
      h('span', { class: 'receipt-value' }, ltr(fmt(d.bill.total)), ' ', t('unit.lbp')),
    ),
    h(
      'p',
      { class: 'help' },
      d.hasKwh ? null : `${t('receipt.noUsage')} `,
      t('receipt.usdNote', { usd: calc.formatUsd(calc.lbpToUsd(d.bill.total, d.tariff.usdRate)), rate: fmt(d.tariff.usdRate) }),
    ),
    h(
      'p',
      { class: 'help' },
      h('a', { href: d.tariff.source.url, ...NEW_TAB, id: 'receipt-source' }, t('receipt.source', { month: month(d.tariff.month) }), icon('external')),
    ),
  );
}

function shareText(d) {
  const f = state.form;
  const lines = [
    t('share.title', { month: month(d.tariff.month) }),
    t('share.sub', { amps: f.amps, kwh: qty(d.kwh) }),
    t('share.official', { total: fmt(d.bill.total), usd: calc.formatUsd(calc.lbpToUsd(d.bill.total, d.tariff.usdRate)) }),
  ];
  if (d.comparison) {
    lines.push(
      t(`share.${d.comparison.status}`, {
        charged: fmt(d.chargedLbp),
        diff: fmt(Math.abs(d.comparison.diff)),
        pct: calc.formatPercent(d.comparison.ratio),
      }),
    );
  }
  const url = appUrl();
  if (url) lines.push('', t('share.cta', { url }));
  return lines.join('\n');
}

function operatorText(d) {
  const f = state.form;
  const lines = [
    t('op.hello'),
    t('op.intro', { month: month(d.tariff.month) }),
    `• ${t('op.fixed', { amps: f.amps, fixed: fmt(d.bill.fixed) })}`,
    `• ${t('op.energy', { kwh: qty(d.kwh), rate: fmt(d.bill.rate), energy: fmt(d.bill.energy) })}`,
  ];
  if (f.vat) lines.push(`• ${t('op.vat', { vat: fmt(d.bill.vat) })}`);
  lines.push(`• ${t('op.total', { total: fmt(d.bill.total) })}`);
  if (d.comparison && d.comparison.status !== 'ok') {
    lines.push('', t('op.charged', { charged: fmt(d.chargedLbp), diff: fmt(Math.abs(d.comparison.diff)) }), t('op.ask'));
  } else {
    lines.push('', t('op.askNoCharged'));
  }
  return lines.join('\n');
}

function renderActions(d) {
  if (!d.hasKwh) return h('p', { class: 'help actions-hint' }, t('action.saveNeedsUsage'));
  const exists = state.history.some((e) => e.month === d.tariff.month);
  const message = shareText(d);
  return h(
    'div',
    { class: 'actions' },
    h(
      'button',
      { class: 'btn btn-primary', id: 'btn-save', type: 'button', onClick: saveBill },
      icon('bookmark'),
      exists ? t('action.update', { month: month(d.tariff.month) }) : t('action.save'),
    ),
    h('a', { class: 'btn btn-quiet', id: 'btn-whatsapp', href: waLink(message), ...NEW_TAB }, icon('bubble'), t('action.whatsapp')),
    h('button', { class: 'btn btn-quiet', id: 'btn-copy', type: 'button', onClick: () => copyText(message) }, icon('copy'), t('action.copy')),
    h(
      'button',
      {
        class: 'btn btn-quiet btn-span',
        id: 'btn-operator',
        type: 'button',
        'aria-expanded': String(state.operatorOpen),
        'aria-controls': 'operator',
        onClick: () => {
          state.operatorOpen = !state.operatorOpen;
          refreshResult();
        },
      },
      icon('mail'),
      t('action.operator'),
    ),
  );
}

function renderOperator(d) {
  const message = operatorText(d);
  return h(
    'section',
    { class: 'card operator', id: 'operator' },
    h('h2', null, t('operator.title')),
    h('p', { class: 'help' }, t('operator.help')),
    h('pre', { class: 'message', id: 'operator-text', tabindex: 0 }, message),
    h(
      'div',
      { class: 'actions actions-stack' },
      h('a', { class: 'btn btn-primary', id: 'btn-operator-send', href: waLink(message), ...NEW_TAB }, icon('bubble'), t('operator.send')),
      h('button', { class: 'btn btn-quiet', id: 'btn-operator-copy', type: 'button', onClick: () => copyText(message) }, icon('copy'), t('operator.copy')),
    ),
  );
}

function saveBill() {
  const d = derive();
  if (!d.hasKwh) return;
  const f = state.form;
  const existing = state.history.find((e) => e.month === d.tariff.month);
  const fromReadings = f.mode === 'readings';
  const entry = {
    id: existing ? existing.id : `${d.tariff.month}-${Date.now().toString(36)}`,
    month: d.tariff.month,
    area: f.area,
    amps: f.amps,
    kwh: d.kwh,
    prev: fromReadings ? calc.parseNumber(f.prev, 'qty') : null,
    curr: fromReadings ? calc.parseNumber(f.curr, 'qty') : null,
    vat: f.vat,
    chargedLbp: d.hasCharged ? d.chargedLbp : null,
    chargedUsd: Number.isFinite(d.chargedUsd) ? d.chargedUsd : null,
    officialLbp: d.bill.total,
    usdRate: d.tariff.usdRate,
    savedAt: new Date().toISOString(),
  };
  state.history = [...state.history.filter((e) => e.month !== entry.month), entry];
  store.set('history', state.history);
  showToast(t(existing ? 'toast.updated' : 'toast.saved', { month: month(entry.month) }));
  render();
}

// ---------- my bills ----------

function editEntry(entry) {
  const fromReadings = Number.isFinite(entry.prev) && Number.isFinite(entry.curr);
  const plain = (n) => qty(n).replace(/,/g, '');
  state.form = {
    ...state.form,
    month: entry.month,
    area: entry.area,
    amps: entry.amps,
    vat: entry.vat === true,
    mode: fromReadings ? 'readings' : 'kwh',
    kwh: fromReadings ? '' : plain(entry.kwh),
    prev: fromReadings ? plain(entry.prev) : '',
    curr: fromReadings ? plain(entry.curr) : '',
    chargedCur: Number.isFinite(entry.chargedUsd) ? 'USD' : 'LBP',
    charged: Number.isFinite(entry.chargedUsd) ? String(entry.chargedUsd) : Number.isFinite(entry.chargedLbp) ? fmt(entry.chargedLbp) : '',
  };
  state.prevFilledFrom = null;
  persistForm();
  go('check');
}

/** Draw the screen again, then move the keyboard focus to one element of it. */
function renderThenFocus(selector) {
  render();
  const el = document.querySelector(selector);
  if (el) el.focus({ preventScroll: true });
}

function deleteEntry(entry) {
  state.history = state.history.filter((e) => e.id !== entry.id);
  state.confirmDelete = null;
  store.set('history', state.history);
  showToast(t('toast.deleted', { month: month(entry.month) }));
  renderThenFocus('main h1');
}

function renderHistory() {
  const entries = [...state.history].sort((a, b) => (a.month < b.month ? 1 : -1));
  const intro = h('div', { class: 'intro' }, h('h1', { tabindex: -1 }, t('history.title')), h('p', { class: 'lead' }, t('history.lead')));

  if (!entries.length) {
    return h(
      'section',
      { class: 'screen' },
      intro,
      h(
        'div',
        { class: 'empty' },
        icon('receipt'),
        h('h2', null, t('history.emptyTitle')),
        h('p', null, t('history.emptyBody')),
        h('a', { class: 'btn btn-primary', id: 'btn-empty-check', href: '#check' }, t('history.emptyCta')),
      ),
    );
  }

  const sum = calc.summarizeHistory(state.data, entries);
  const blocks = [intro];

  if (sum.compared > 0) {
    const sign = sum.diffUsd > 0.005 ? '+' : sum.diffUsd < -0.005 ? '−' : '';
    const tone = sum.diffUsd > 0.005 ? ' tile-over' : sum.diffUsd < -0.005 ? ' tile-under' : '';
    blocks.push(
      h(
        'div',
        { class: 'tiles' },
        h('div', { class: 'tile' }, h('span', { class: 'tile-label' }, t('history.paid')), ltr(usdText(sum.paidUsd), 'tile-value')),
        h('div', { class: 'tile' }, h('span', { class: 'tile-label' }, t('history.official')), ltr(usdText(sum.officialUsd), 'tile-value')),
        h(
          'div',
          { class: `tile${tone}`, id: 'tile-diff' },
          h('span', { class: 'tile-label' }, t('history.diff')),
          ltr(`${sign}${usdText(Math.abs(sum.diffUsd))}`, 'tile-value'),
        ),
      ),
    );
  }

  const rows = chartRows(entries);
  if (rows.length >= 2) {
    const average = sum.paidUsd / sum.compared;
    blocks.push(
      h(
        'section',
        { class: 'card' },
        h('h2', null, t('history.chartTitle')),
        h(
          'div',
          { class: 'legend' },
          h('span', { class: 'legend-item legend-official' }, t('history.legendOfficial')),
          h('span', { class: 'legend-item legend-paid' }, t('history.legendPaid')),
        ),
        historyChart(rows),
        historyTable(rows),
        h('p', { class: 'help' }, t('history.yearly', { avg: calc.formatUsd(average), year: fmt(average * 12) })),
      ),
    );
  }

  blocks.push(h('h2', { class: 'section-title' }, t('history.listTitle')), h('ul', { class: 'entries' }, entries.map(renderEntry)));
  return h('section', { class: 'screen' }, blocks);
}

function renderEntry(entry) {
  const ev = calc.evaluateEntry(state.data, entry);
  let pill = h('span', { class: 'pill' }, t('history.noCharged'));
  if (ev.comparison) {
    const abs = fmt(Math.abs(ev.comparison.diff));
    const label = { ok: t('history.statusOk'), over: t('history.statusOver', { diff: abs }), under: t('history.statusUnder', { diff: abs }) };
    pill = h('span', { class: `pill pill-${ev.comparison.status}` }, label[ev.comparison.status]);
  }
  const confirming = state.confirmDelete === entry.id;
  return h(
    'li',
    { class: 'entry', id: `entry-${entry.month}` },
    h('div', { class: 'entry-head' }, h('h3', null, month(entry.month)), pill),
    h('p', { class: 'entry-meta' }, t('history.entryMeta', { amps: entry.amps, kwh: qty(entry.kwh) })),
    h(
      'p',
      { class: 'entry-amounts' },
      ev.chargedLbp != null ? h('span', null, t('history.entryPaid', { amount: fmt(ev.chargedLbp) })) : null,
      h('span', null, t('history.entryOfficial', { amount: fmt(ev.official) })),
    ),
    confirming
      ? h(
          'div',
          { class: 'entry-actions', role: 'group', 'aria-label': t('history.confirmDelete', { month: month(entry.month) }) },
          h('span', { class: 'entry-confirm' }, t('history.confirmDelete', { month: month(entry.month) })),
          h('button', { class: 'btn btn-small btn-danger', id: `btn-yes-${entry.month}`, type: 'button', onClick: () => deleteEntry(entry) }, t('history.confirmYes')),
          h(
            'button',
            {
              class: 'btn btn-small btn-quiet',
              id: `btn-no-${entry.month}`,
              type: 'button',
              onClick: () => {
                state.confirmDelete = null;
                renderThenFocus(`#btn-delete-${entry.month}`);
              },
            },
            t('history.confirmNo'),
          ),
        )
      : h(
          'div',
          { class: 'entry-actions' },
          h('button', { class: 'btn btn-small btn-quiet', id: `btn-edit-${entry.month}`, type: 'button', onClick: () => editEntry(entry) }, icon('pencil'), t('history.edit')),
          h(
            'button',
            {
              class: 'btn btn-small btn-quiet',
              id: `btn-delete-${entry.month}`,
              type: 'button',
              onClick: () => {
                state.confirmDelete = entry.id;
                // "Cancel" gets the focus, so a second press of Enter deletes nothing.
                renderThenFocus(`#btn-no-${entry.month}`);
              },
            },
            icon('trash'),
            t('history.delete'),
          ),
        ),
  );
}

// ---------- charts ----------

/** Round gridline values that never go above the largest value drawn. */
function niceTicks(max, target = 3) {
  if (!(max > 0)) return [];
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const step = (n >= 5 ? 5 : n >= 2 ? 2 : 1) * pow;
  const ticks = [];
  for (let v = step; v <= max * 1.0001; v += step) ticks.push(v);
  return ticks;
}

function axisLabels(keys, xAt, baseY) {
  const every = keys.length <= 6 ? 1 : keys.length <= 12 ? 2 : 3;
  const last = keys.length - 1;
  let shownYear = '';
  return keys.map((key, i) => {
    if ((last - i) % every !== 0) return null;
    // The year goes under the first label, and again where the year changes.
    const year = key.slice(0, 4);
    const withYear = year !== shownYear;
    shownYear = year;
    return s(
      'text',
      { class: 'chart-text', x: xAt(i), y: baseY, 'text-anchor': 'middle' },
      monthShort(key, state.lang),
      withYear ? s('tspan', { class: 'chart-year', x: xAt(i), dy: 12 }, year) : null,
    );
  });
}

let openReadout = null; // the chart whose readout is showing, if any

/**
 * Wraps a chart so that one month at a time can be read off it: under the
 * mouse, under a finger, or with the arrow keys. `mark(i)` highlights month i
 * in the drawing (-1 clears it) and `describe(i)` returns the readout content.
 */
function chartFrame(svg, { label, count, width, xAt, describe, mark }) {
  const tip = h('div', { class: 'chart-tip', role: 'status', 'aria-live': 'polite' });
  const frame = h('div', { class: 'chart-frame', tabindex: 0, role: 'group', 'aria-label': `${label}. ${t('chart.keys')}` }, svg, tip);
  const api = { frame, hide };
  let active = -1;

  function show(index) {
    const i = Math.max(0, Math.min(count - 1, index));
    if (i === active) return;
    active = i;
    mark(i);
    tip.replaceChildren(...describe(i));
    tip.classList.add('is-visible');
    // Beside the month, so the readout never covers the marks it describes.
    const frameWidth = frame.clientWidth;
    const x = (xAt(i) / width) * frameWidth;
    const gap = 12;
    const fitsAfter = x + gap + tip.offsetWidth <= frameWidth;
    tip.style.left = `${fitsAfter ? x + gap : Math.max(0, x - gap - tip.offsetWidth)}px`;
    if (openReadout && openReadout !== api) openReadout.hide();
    openReadout = api;
  }

  function hide() {
    if (active === -1) return;
    active = -1;
    mark(-1);
    tip.classList.remove('is-visible');
    if (openReadout === api) openReadout = null;
  }

  // The pointer only has to be nearest to a month, not exactly on a mark.
  const fromPointer = (e) => {
    const box = svg.getBoundingClientRect();
    if (!box.width) return;
    const x = ((e.clientX - box.left) / box.width) * width;
    let best = 0;
    for (let i = 1; i < count; i += 1) {
      if (Math.abs(xAt(i) - x) < Math.abs(xAt(best) - x)) best = i;
    }
    show(best);
  };
  svg.addEventListener('pointermove', fromPointer);
  svg.addEventListener('pointerdown', fromPointer);
  svg.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') hide();
  });
  frame.addEventListener('focus', () => {
    if (active === -1 && frame.matches(':focus-visible')) show(count - 1);
  });
  frame.addEventListener('blur', hide);
  frame.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) {
      e.preventDefault();
      show(active === -1 ? count - 1 : active + step);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      show(e.key === 'Home' ? 0 : count - 1);
    } else if (e.key === 'Escape') {
      hide();
    }
  });

  return frame;
}

function tariffChart(months) {
  const W = 340;
  const H = 190;
  const L = 48;
  const R = 16;
  const T = 26;
  const B = 40;
  const last = months.length - 1;
  const max = Math.max(...months.map((m) => m.kwhCity));
  const xAt = (i) => L + (last === 0 ? (W - L - R) / 2 : (i * (W - L - R)) / last);
  const yAt = (v) => T + (H - T - B) * (1 - v / max);
  const points = months.map((m, i) => [xAt(i), yAt(m.kwhCity)]);
  const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${xAt(last).toFixed(1)} ${yAt(0)} L${xAt(0).toFixed(1)} ${yAt(0)} Z`;
  const first = months[0];
  const latest = months[last];
  // The label of the latest value sits clear of the points just before it.
  const labelY = Math.min(...points.slice(-3).map((point) => point[1])) - 9;

  const cross = s('line', { class: 'chart-cross', y1: T - 8, y2: yAt(0), visibility: 'hidden' });
  const dot = s('circle', { class: 'chart-end', r: 4.5, visibility: 'hidden' });

  const svg = s(
    'svg',
    {
      class: 'chart',
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': `${t('tariffs.chartTitle')}: ${month(first.month)} ${fmt(first.kwhCity)}, ${month(latest.month)} ${fmt(latest.kwhCity)}`,
    },
    niceTicks(max).map((v) => [
      s('line', { class: 'chart-grid', x1: L, x2: W - R, y1: yAt(v), y2: yAt(v) }),
      s('text', { class: 'chart-text', x: L - 6, y: yAt(v) + 3.5, 'text-anchor': 'end' }, fmt(v)),
    ]),
    s('line', { class: 'chart-base', x1: L, x2: W - R, y1: yAt(0), y2: yAt(0) }),
    s('path', { class: 'chart-area', d: area }),
    s('path', { class: 'chart-line', d: line }),
    cross,
    s('circle', { class: 'chart-end', cx: points[last][0], cy: points[last][1], r: 4.5 }),
    s('text', { class: 'chart-text chart-emph', x: points[last][0] + 5, y: labelY, 'text-anchor': 'end' }, fmt(latest.kwhCity)),
    axisLabels(months.map((m) => m.month), xAt, H - B + 15),
    dot,
  );

  return chartFrame(svg, {
    label: t('tariffs.chartTitle'),
    count: months.length,
    width: W,
    xAt,
    describe: (i) => [
      h('span', { class: 'tip-title' }, month(months[i].month)),
      h('span', { class: 'tip-row' }, h('i', { class: 'tip-key tip-key-official' }), h('b', null, ltr(fmt(months[i].kwhCity))), t('unit.lbp')),
    ],
    mark: (i) => {
      const on = i >= 0;
      cross.setAttribute('visibility', on ? 'visible' : 'hidden');
      dot.setAttribute('visibility', on ? 'visible' : 'hidden');
      if (!on) return;
      cross.setAttribute('x1', points[i][0]);
      cross.setAttribute('x2', points[i][0]);
      dot.setAttribute('cx', points[i][0]);
      dot.setAttribute('cy', points[i][1]);
    },
  });
}

/** What was paid and the official amount, in dollars, for the last 12 saved bills that have both. */
function chartRows(entries) {
  return entries
    .map((entry) => ({ entry, ev: calc.evaluateEntry(state.data, entry) }))
    .filter((r) => r.ev.chargedLbp != null)
    .sort((a, b) => (a.entry.month < b.entry.month ? -1 : 1))
    .slice(-12)
    .map((r) => ({
      key: r.entry.month,
      paid: calc.lbpToUsd(r.ev.chargedLbp, r.ev.usdRate),
      official: calc.lbpToUsd(r.ev.official, r.ev.usdRate),
    }));
}

function historyChart(rows) {
  const W = 340;
  const H = 190;
  const L = 40;
  const R = 8;
  const T = 30;
  const B = 40;
  const max = Math.max(...rows.map((r) => Math.max(r.paid, r.official)));
  const slot = (W - L - R) / rows.length;
  const bar = Math.min(16, slot * 0.32);
  const xAt = (i) => L + slot * (i + 0.5);
  const yAt = (v) => T + (H - T - B) * (1 - v / max);
  const base = yAt(0);

  // A column with a rounded top and a square foot on the baseline.
  const column = (x, value, className) => {
    const top = yAt(value);
    const r = Math.min(4, bar / 2, Math.max(0, base - top));
    const n = (v) => v.toFixed(1);
    return s('path', {
      class: className,
      d: `M${n(x)} ${n(base)} V${n(top + r)} Q${n(x)} ${n(top)} ${n(x + r)} ${n(top)} H${n(x + bar - r)} Q${n(x + bar)} ${n(top)} ${n(x + bar)} ${n(top + r)} V${n(base)} Z`,
    });
  };
  const groups = rows.map((r, i) =>
    s('g', { class: 'chart-group' }, column(xAt(i) - bar - 1, r.official, 'chart-bar-official'), column(xAt(i) + 1, r.paid, 'chart-bar-paid')),
  );

  const svg = s(
    'svg',
    {
      class: 'chart',
      viewBox: `0 0 ${W} ${H}`,
      role: 'img',
      'aria-label': `${t('history.chartTitle')}: ${rows.map((r) => `${month(r.key)} ${usdText(r.paid)} / ${usdText(r.official)}`).join(', ')}`,
    },
    niceTicks(max).map((v) => [
      s('line', { class: 'chart-grid', x1: L, x2: W - R, y1: yAt(v), y2: yAt(v) }),
      s('text', { class: 'chart-text', x: L - 6, y: yAt(v) + 3.5, 'text-anchor': 'end' }, fmt(v)),
    ]),
    s('line', { class: 'chart-base', x1: L, x2: W - R, y1: base, y2: base }),
    groups,
    axisLabels(rows.map((r) => r.key), xAt, H - B + 15),
  );

  return chartFrame(svg, {
    label: t('history.chartTitle'),
    count: rows.length,
    width: W,
    xAt,
    describe: (i) => [
      h('span', { class: 'tip-title' }, month(rows[i].key)),
      h('span', { class: 'tip-row' }, h('i', { class: 'tip-key tip-key-official' }), h('b', null, ltr(usdText(rows[i].official))), t('history.legendOfficial')),
      h('span', { class: 'tip-row' }, h('i', { class: 'tip-key tip-key-paid' }), h('b', null, ltr(usdText(rows[i].paid))), t('history.legendPaid')),
    ],
    mark: (i) => groups.forEach((group, j) => group.classList.toggle('is-dim', i >= 0 && j !== i)),
  });
}

/** The same numbers as the chart, as a table. */
function historyTable(rows) {
  return h(
    'details',
    { class: 'chart-data' },
    h('summary', null, t('history.showTable')),
    h(
      'table',
      { class: 'table table-compact' },
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          h('th', { scope: 'col' }, t('tariffs.colMonth')),
          h('th', { scope: 'col', class: 'col-num' }, `${t('history.legendOfficial')} ($)`),
          h('th', { scope: 'col', class: 'col-num' }, `${t('history.legendPaid')} ($)`),
        ),
      ),
      h(
        'tbody',
        null,
        [...rows].reverse().map((r) =>
          h(
            'tr',
            null,
            h('th', { scope: 'row' }, month(r.key)),
            h('td', { class: 'col-num' }, ltr(calc.formatUsd(r.official))),
            h('td', { class: 'col-num' }, ltr(calc.formatUsd(r.paid))),
          ),
        ),
      ),
    ),
  );
}

// ---------- tariffs ----------

function renderTariffs() {
  const newestFirst = calc.sortedMonths(state.data);
  const oldestFirst = [...newestFirst].reverse();
  const latest = newestFirst[0];
  const before = newestFirst[1];

  let change = null;
  if (before) {
    const ratio = latest.kwhCity / before.kwhCity - 1;
    const pct = calc.formatPercent(ratio);
    const key = Math.abs(ratio) < 0.0005 ? 'tariffs.same' : ratio > 0 ? 'tariffs.up' : 'tariffs.down';
    const tone = Math.abs(ratio) < 0.0005 ? '' : ratio > 0 ? ' pill-over' : ' pill-ok';
    change = h('span', { class: `pill${tone}`, id: 'tariff-change' }, t(key, { pct, month: month(before.month) }));
  }

  return h(
    'section',
    { class: 'screen' },
    h('div', { class: 'intro' }, h('h1', { tabindex: -1 }, t('tariffs.title')), h('p', { class: 'lead' }, t('tariffs.lead'))),
    h(
      'section',
      { class: 'card' },
      h('p', { class: 'eyebrow' }, t('tariffs.latest', { month: month(latest.month) })),
      h('p', { class: 'big-figure' }, ltr(fmt(latest.kwhCity)), ' ', h('small', null, t('tariffs.perKwhCity'))),
      change,
      oldestFirst.length > 1 ? [h('h2', { class: 'chart-title' }, t('tariffs.chartTitle')), tariffChart(oldestFirst)] : null,
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', null, t('tariffs.fixedTitle')),
      h(
        'dl',
        { class: 'facts' },
        h('div', null, h('dt', null, t('tariffs.fixed5')), h('dd', null, ltr(fmt(latest.fixed5)), ' ', t('unit.lbp'))),
        h('div', null, h('dt', null, t('tariffs.fixed10')), h('dd', null, ltr(fmt(latest.fixed10)), ' ', t('unit.lbp'))),
        h('div', null, h('dt', null, t('tariffs.fixedExtra')), h('dd', null, ltr(`+${fmt(latest.extraPer5A)}`), ' ', t('unit.lbp'))),
      ),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', null, t('tariffs.tableTitle')),
      h(
        'div',
        { class: 'table-wrap', tabindex: 0, role: 'region', 'aria-label': t('tariffs.tableTitle') },
        h(
          'table',
          { class: 'table', id: 'tariff-table' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { scope: 'col' }, t('tariffs.colMonth')),
              h('th', { scope: 'col', class: 'col-num' }, t('tariffs.colCity')),
              h('th', { scope: 'col', class: 'col-num' }, t('tariffs.colExtended')),
              h('th', { scope: 'col', class: 'col-num col-extra' }, t('tariffs.colDiesel')),
            ),
          ),
          h(
            'tbody',
            null,
            newestFirst.map((m) =>
              h(
                'tr',
                null,
                h(
                  'th',
                  { scope: 'row' },
                  month(m.month),
                  h('a', { class: 'cell-source', href: m.source.url, ...NEW_TAB }, m.source[state.lang] || m.source.ar, icon('external')),
                ),
                h('td', { class: 'col-num' }, ltr(fmt(m.kwhCity))),
                h('td', { class: 'col-num' }, ltr(fmt(m.kwhExtended))),
                h('td', { class: 'col-num col-extra' }, m.diesel20L ? ltr(fmt(m.diesel20L)) : '–'),
              ),
            ),
          ),
        ),
      ),
    ),
    h(
      'p',
      { class: 'help foot' },
      t('tariffs.updated', { date: dateLabel(state.data.updatedOn, state.lang) }),
      ' · ',
      h('a', { href: state.data.ministryUrl, ...NEW_TAB }, t('tariffs.ministry'), icon('external')),
    ),
  );
}

// ---------- your rights ----------

function renderRights() {
  const { complaints, invoiceSource, rulesSource } = state.data;
  const latest = calc.latestTariff(state.data);
  const example = calc.officialBill(latest, { amps: 10, kwh: 100, area: 'city' });
  const out = (href, label) => h('a', { href, ...NEW_TAB }, label, icon('external'));
  const source = () => h('p', { class: 'help' }, out(rulesSource.url, t('rights.source', { month: month(rulesSource.month) })));

  return h(
    'section',
    { class: 'screen' },
    h('div', { class: 'intro' }, h('h1', { tabindex: -1 }, t('rights.title')), h('p', { class: 'lead' }, t('rights.lead'))),
    h(
      'section',
      { class: 'card' },
      h('h2', null, t('rights.calcTitle')),
      h('p', null, t('rights.calcBody')),
      h('p', null, t('rights.calcExample', { month: month(latest.month) })),
      // Sums are written left to right in both languages, as they are at school in Lebanon.
      h(
        'p',
        { class: 'formula', dir: 'ltr' },
        h('span', null, `${fmt(example.fixed)} + (100 × ${fmt(example.rate)})`),
        h('span', null, `= ${fmt(example.total)} `, h('bdi', null, t('unit.lbp'))),
      ),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', null, t('rights.noAddTitle')),
      h('p', null, t('rights.noAddIntro')),
      h('ol', { class: 'rules' }, h('li', null, t('rights.noAdd1')), h('li', null, t('rights.noAdd2')), h('li', null, t('rights.noAdd3'))),
      source(),
    ),
    h('section', { class: 'card' }, h('h2', null, t('rights.meterTitle')), h('p', null, t('rights.meterBody')), source()),
    h(
      'section',
      { class: 'card' },
      h('h2', null, t('rights.billTitle')),
      h('p', null, t('rights.billBody')),
      h(
        'p',
        { class: 'help' },
        out(invoiceSource.url, t('rights.billSource', { name: invoiceSource[state.lang] || invoiceSource.ar, date: dateLabel(invoiceSource.date, state.lang) })),
      ),
    ),
    h(
      'section',
      { class: 'card', id: 'complain' },
      h('h2', null, t('rights.complainTitle')),
      h('p', null, t('rights.complainBody')),
      h(
        'ul',
        { class: 'rules' },
        h('li', null, t('rights.complainHotline'), ' ', h('a', { class: 'tel', id: 'hotline', href: `tel:${complaints.hotline}` }, ltr(complaints.hotline))),
        h('li', null, out(complaints.platformUrl, t('rights.complainPlatform'))),
        h('li', null, t('rights.complainApp', { app: complaints.appName })),
      ),
      h('p', null, t('rights.complainTip')),
      h('p', { class: 'help' }, out(complaints.sourceUrl, t('rights.complainSource'))),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', null, t('rights.tipsTitle')),
      h('ul', { class: 'rules' }, h('li', null, t('rights.tip1')), h('li', null, t('rights.tip2')), h('li', null, t('rights.tip3'))),
    ),
    h(
      'section',
      { class: 'card card-quiet' },
      h('h2', null, t('rights.aboutTitle')),
      h('p', null, t('rights.aboutBody')),
      h('p', null, t('rights.aboutLocal')),
      h('p', null, t('rights.privacy')),
    ),
  );
}

// ---------- start ----------

async function loadData() {
  try {
    const response = await fetch('data/tariffs.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data || !Array.isArray(data.months) || data.months.length === 0) throw new Error('no months');
    if (!data.complaints || !data.invoiceSource || !data.rulesSource) throw new Error('incomplete data');
    state.data = data;
    state.loadError = false;
    if (!calc.findTariff(data, state.form.month)) state.form.month = calc.latestTariff(data).month;
    autofillPreviousReading();
  } catch (_) {
    state.loadError = true;
  }
  render();
}

function start() {
  loadSavedState();
  applyLang();
  state.tab = tabFromHash();
  document.body.appendChild(toastEl);
  render();

  window.addEventListener('hashchange', () => {
    state.tab = tabFromHash();
    state.confirmDelete = null;
    render();
    window.scrollTo(0, 0);
    const heading = document.querySelector('main h1');
    if (heading) heading.focus({ preventScroll: true });
  });

  // A chart readout opened with a finger closes on the next touch elsewhere.
  document.addEventListener('pointerdown', (e) => {
    if (openReadout && !openReadout.frame.contains(e.target)) openReadout.hide();
  });

  loadData();

  // Offline use is a bonus; the app works without it. Some embedded views
  // refuse even the question, hence the try.
  try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  } catch (_) {
    // Not available here.
  }
}

start();
