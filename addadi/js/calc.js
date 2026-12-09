// Bill calculation for private generator subscriptions in Lebanon.
// Pure functions only: no DOM and no storage, so the same file runs in the
// browser and in the Node test runner.
//
// The official bill, as published monthly by the Ministry of Energy and Water:
//   fixed fee for the breaker size + (kWh used x price per kWh for the area)
// A VAT-registered operator may add VAT on top; nothing else may be added.

const EASTERN_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Replace Arabic-Indic and Persian digits with 0-9. */
export function normalizeDigits(input) {
  return String(input == null ? '' : input).replace(/[٠-٩۰-۹]/g, (d) => {
    const i = EASTERN_DIGITS.indexOf(d);
    return String(i >= 0 ? i : PERSIAN_DIGITS.indexOf(d));
  });
}

/**
 * Parse what a person typed into a number, or NaN when there is no digit.
 *
 * kind 'qty'  (kWh, meter readings): a dot is a decimal point, as on the
 *             meter. So is a comma ("120,5" from a French keypad), except in
 *             the one shape people use for thousands: "1,250" or "12,345".
 * kind 'usd'  a single separator followed by exactly three digits is a
 *             thousands separator ("1,200"), otherwise a decimal point.
 * kind 'lbp'  like 'usd', then rounded: pounds have no decimals in practice,
 *             and official statements write "385.000".
 */
export function parseNumber(input, kind = 'qty') {
  let text = normalizeDigits(input).replace(/٫/g, '.').replace(/٬/g, ',');
  text = text.replace(/[^\d.,]/g, '');
  if (!/\d/.test(text)) return NaN;

  const dots = (text.match(/\./g) || []).length;
  const commas = (text.match(/,/g) || []).length;
  let decimalSep = null;

  if (dots > 0 && commas > 0) {
    decimalSep = text.lastIndexOf('.') > text.lastIndexOf(',') ? '.' : ',';
    // "1.234.567,89": the kind that repeats cannot be the decimal one.
    if ((decimalSep === '.' ? dots : commas) > 1) decimalSep = null;
  } else if (dots + commas === 1) {
    const sep = dots ? '.' : ',';
    const [before, after] = text.split(sep);
    const looksLikeThousands = after.length === 3 && before.length >= 1 && before.length <= 3 && Number(before) > 0;
    const groupsThousands = looksLikeThousands && (kind !== 'qty' || sep === ',');
    decimalSep = groupsThousands ? null : sep;
  }

  let normalized;
  if (decimalSep) {
    const at = text.lastIndexOf(decimalSep);
    normalized = `${text.slice(0, at).replace(/[.,]/g, '')}.${text.slice(at + 1).replace(/[.,]/g, '')}`;
  } else {
    normalized = text.replace(/[.,]/g, '');
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) return NaN;
  return kind === 'lbp' ? Math.round(value) : value;
}

/** Fixed monthly fee in LBP for a breaker size, in amperes. */
export function fixedFee(tariff, amps) {
  const a = Number(amps);
  if (!Number.isFinite(a) || a <= 0) throw new RangeError('amps must be a positive number');
  if (a <= 5) return tariff.fixed5;
  const extraSteps = Math.max(0, Math.ceil((a - 10) / 5));
  return tariff.fixed10 + extraSteps * tariff.extraPer5A;
}

/** Price per kWh in LBP for the subscriber's area: 'city' or 'extended'. */
export function kwhRate(tariff, area) {
  return area === 'extended' ? tariff.kwhExtended : tariff.kwhCity;
}

/**
 * The official bill for one month.
 * Returns every line in whole LBP: { rate, fixed, energy, subtotal, vat, total }.
 */
export function officialBill(tariff, { amps, kwh = 0, area = 'city', vat = false, vatRate = 0.11 } = {}) {
  const rate = kwhRate(tariff, area);
  const fixed = fixedFee(tariff, amps);
  const used = Number.isFinite(kwh) && kwh > 0 ? kwh : 0;
  const energy = Math.round(used * rate);
  const subtotal = fixed + energy;
  const vatAmount = vat ? Math.round(subtotal * vatRate) : 0;
  return { rate, fixed, energy, subtotal, vat: vatAmount, total: subtotal + vatAmount };
}

// A bill counts as matching when it is within 1% of the official amount, or
// within 50,000 LBP (about half a dollar) on small bills: operators round to
// the nearest dollar or to the nearest 10,000 LBP.
export const TOLERANCE = { ratio: 0.01, lbp: 50000 };

/**
 * Compare what was charged with the official amount, both in LBP.
 * status is 'ok', 'over' or 'under'; diff is charged - official.
 */
export function compareBill(officialLbp, chargedLbp, tolerance = TOLERANCE) {
  const diff = chargedLbp - officialLbp;
  const allowed = Math.max(tolerance.lbp, officialLbp * tolerance.ratio);
  const status = diff > allowed ? 'over' : diff < -allowed ? 'under' : 'ok';
  return { status, diff, ratio: officialLbp > 0 ? diff / officialLbp : 0 };
}

/**
 * For a bill with no meter reading: how many kWh the charged amount pays for
 * at the official tariff. Negative when the amount is below the fixed fee.
 */
export function impliedKwh(tariff, { amps, area = 'city', vat = false, vatRate = 0.11, chargedLbp }) {
  const net = vat ? chargedLbp / (1 + vatRate) : chargedLbp;
  return (net - fixedFee(tariff, amps)) / kwhRate(tariff, area);
}

/** The price per kWh the subscriber actually paid, after the fixed fee and VAT. */
export function effectiveKwhPrice(tariff, { amps, kwh, vat = false, vatRate = 0.11, chargedLbp }) {
  if (!(kwh > 0)) return NaN;
  const net = vat ? chargedLbp / (1 + vatRate) : chargedLbp;
  return (net - fixedFee(tariff, amps)) / kwh;
}

export function lbpToUsd(lbp, usdRate) {
  return lbp / usdRate;
}

export function usdToLbp(usd, usdRate) {
  return Math.round(usd * usdRate);
}

/** Months sorted newest first. Does not modify the input. */
export function sortedMonths(data) {
  return [...data.months].sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0));
}

export function findTariff(data, month) {
  return data.months.find((m) => m.month === month) || null;
}

export function latestTariff(data) {
  return sortedMonths(data)[0] || null;
}

/** "2026-11" -> { year: 2026, month: 11 } */
export function splitMonth(key) {
  const [y, m] = String(key).split('-').map(Number);
  return { year: y, month: m };
}

/** The month before "2026-01" is "2025-12". */
export function previousMonth(key) {
  const { year, month } = splitMonth(key);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}

/** Months since year 0, so two month keys can be subtracted. */
export function monthIndex(key) {
  const { year, month } = splitMonth(key);
  return year * 12 + (month - 1);
}

/**
 * The VAT rate for one month: its own `vatRate` when the data file gives one,
 * otherwise the file's default. This lets a rate change apply from a given
 * month without altering the months before it.
 */
export function vatRateFor(data, tariff) {
  return tariff && Number.isFinite(tariff.vatRate) ? tariff.vatRate : data.vatRate;
}

/**
 * True when a tariff newer than the latest one in the data has probably been
 * published. The tariff for a month comes out in its last days, sometimes a
 * day or two into the next month.
 */
export function isStale(data, now = new Date()) {
  const latest = latestTariff(data);
  if (!latest) return false;
  const behind = now.getFullYear() * 12 + now.getMonth() - monthIndex(latest.month);
  return behind > 2 || (behind === 2 && now.getDate() >= 3);
}

/**
 * Recompute one saved bill against the tariff data.
 * Falls back to the amounts stored with the entry when its month is no
 * longer in the data.
 */
export function evaluateEntry(data, entry) {
  const tariff = findTariff(data, entry.month);
  const usdRate = tariff ? tariff.usdRate : entry.usdRate;
  const official = tariff
    ? officialBill(tariff, { amps: entry.amps, kwh: entry.kwh, area: entry.area, vat: entry.vat, vatRate: vatRateFor(data, tariff) }).total
    : entry.officialLbp;
  const hasCharged = Number.isFinite(entry.chargedLbp);
  const comparison = hasCharged ? compareBill(official, entry.chargedLbp) : null;
  return { official, usdRate, chargedLbp: hasCharged ? entry.chargedLbp : null, comparison };
}

/**
 * Totals across saved bills. Paid, official and difference only count the
 * bills that have a charged amount, so the three figures stay comparable.
 */
export function summarizeHistory(data, entries) {
  const sum = { count: entries.length, compared: 0, kwh: 0, paidLbp: 0, officialLbp: 0, paidUsd: 0, officialUsd: 0 };
  for (const entry of entries) {
    const ev = evaluateEntry(data, entry);
    sum.kwh += entry.kwh || 0;
    if (ev.chargedLbp == null) continue;
    sum.compared += 1;
    sum.paidLbp += ev.chargedLbp;
    sum.officialLbp += ev.official;
    sum.paidUsd += lbpToUsd(ev.chargedLbp, ev.usdRate);
    sum.officialUsd += lbpToUsd(ev.official, ev.usdRate);
  }
  sum.diffLbp = sum.paidLbp - sum.officialLbp;
  sum.diffUsd = sum.paidUsd - sum.officialUsd;
  return sum;
}

// ---------- formatting ----------

const INT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const USD = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const QTY = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const PCT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/** 6730840 -> "6,730,840". Western digits in both languages, as on Lebanese bills. */
export function formatInt(n) {
  return INT.format(Math.round(n));
}

/** 75.0372 -> "75.04" */
export function formatUsd(n) {
  return USD.format(n);
}

/** 120 -> "120", 120.456 -> "120.46" */
export function formatQty(n) {
  return QTY.format(n);
}

/** 0.1886 -> "18.9" */
export function formatPercent(ratio) {
  return PCT.format(Math.abs(ratio) * 100);
}
