import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeDigits,
  parseNumber,
  fixedFee,
  kwhRate,
  officialBill,
  compareBill,
  impliedKwh,
  effectiveKwhPrice,
  lbpToUsd,
  usdToLbp,
  sortedMonths,
  findTariff,
  latestTariff,
  previousMonth,
  monthIndex,
  vatRateFor,
  isStale,
  evaluateEntry,
  summarizeHistory,
  formatInt,
  formatUsd,
  formatQty,
  formatPercent,
} from '../js/calc.js';

// November 2026, as published by the Ministry of Energy and Water.
const NOV = {
  month: '2026-11',
  kwhCity: 50382,
  kwhExtended: 55420,
  fixed5: 385000,
  fixed10: 685000,
  extraPer5A: 300000,
  usdRate: 89700,
};
const OCT = { ...NOV, month: '2026-10', kwhCity: 40000, kwhExtended: 44000 };
const DATA = { vatRate: 0.11, months: [OCT, NOV] };

test('normalizeDigits converts Arabic-Indic and Persian digits', () => {
  assert.equal(normalizeDigits('١٢٣٤٥٦٧٨٩٠'), '1234567890');
  assert.equal(normalizeDigits('۱۲۳'), '123');
  assert.equal(normalizeDigits('12 ك.و.س'), '12 ك.و.س');
  assert.equal(normalizeDigits(null), '');
});

test('parseNumber reads quantities with a decimal point or comma', () => {
  assert.equal(parseNumber('120'), 120);
  assert.equal(parseNumber('120.5'), 120.5);
  assert.equal(parseNumber('120,5'), 120.5);
  assert.equal(parseNumber('0,125'), 0.125);
  assert.equal(parseNumber('١٢٠٫٥'), 120.5);
  assert.equal(parseNumber('.5'), 0.5);
  assert.equal(parseNumber('5.'), 5);
  assert.equal(parseNumber(' 1 234.5 kWh'), 1234.5);
  // A meter that shows three decimals must not be read as thousands.
  assert.equal(parseNumber('123.456'), 123.456);
  // A comma before exactly three digits groups thousands, as people write a reading.
  assert.equal(parseNumber('1,250'), 1250);
  assert.equal(parseNumber('12,345'), 12345);
  assert.equal(parseNumber('12,345.6'), 12345.6);
  assert.equal(parseNumber('1,234,567'), 1234567);
});

test('parseNumber reads money the way people in Lebanon write it', () => {
  assert.equal(parseNumber('6,730,840', 'lbp'), 6730840);
  assert.equal(parseNumber('6.730.840', 'lbp'), 6730840);
  assert.equal(parseNumber('385.000', 'lbp'), 385000);
  assert.equal(parseNumber('50.382 ل.ل', 'lbp'), 50382);
  assert.equal(parseNumber('٦٨٥٬٠٠٠', 'lbp'), 685000);
  assert.equal(parseNumber('6730840.4', 'lbp'), 6730840);
  assert.equal(parseNumber('75.04', 'usd'), 75.04);
  assert.equal(parseNumber('75,5', 'usd'), 75.5);
  assert.equal(parseNumber('$1,200', 'usd'), 1200);
  assert.equal(parseNumber('1,200.50', 'usd'), 1200.5);
  assert.equal(parseNumber('0,500', 'usd'), 0.5);
});

test('parseNumber returns NaN when there is nothing to read', () => {
  assert.ok(Number.isNaN(parseNumber('')));
  assert.ok(Number.isNaN(parseNumber('   ')));
  assert.ok(Number.isNaN(parseNumber('abc', 'lbp')));
  assert.ok(Number.isNaN(parseNumber(null, 'usd')));
  assert.ok(Number.isNaN(parseNumber('.', 'qty')));
});

test('fixedFee follows the ministry rule: 5A, 10A, then a step per extra 5A', () => {
  assert.equal(fixedFee(NOV, 5), 385000);
  assert.equal(fixedFee(NOV, 10), 685000);
  assert.equal(fixedFee(NOV, 15), 985000);
  assert.equal(fixedFee(NOV, 20), 1285000);
  assert.equal(fixedFee(NOV, 30), 1885000);
  assert.equal(fixedFee(NOV, 60), 3685000);
  // Sizes between steps are charged as the next step up.
  assert.equal(fixedFee(NOV, 7.5), 685000);
  assert.equal(fixedFee(NOV, 12), 985000);
  assert.throws(() => fixedFee(NOV, 0), RangeError);
  assert.throws(() => fixedFee(NOV, 'x'), RangeError);
});

test('kwhRate picks the price for the area', () => {
  assert.equal(kwhRate(NOV, 'city'), 50382);
  assert.equal(kwhRate(NOV, 'extended'), 55420);
  assert.equal(kwhRate(NOV, undefined), 50382);
});

test('officialBill: 10A and 120 kWh in a city, November 2026', () => {
  const bill = officialBill(NOV, { amps: 10, kwh: 120, area: 'city' });
  assert.deepEqual(bill, {
    rate: 50382,
    fixed: 685000,
    energy: 6045840,
    subtotal: 6730840,
    vat: 0,
    total: 6730840,
  });
});

test('officialBill: the higher rate for villages above 700 m or long networks', () => {
  const bill = officialBill(NOV, { amps: 10, kwh: 120, area: 'extended' });
  assert.equal(bill.energy, 6650400);
  assert.equal(bill.total, 7335400);
});

test('officialBill: 5A, fractional kWh is rounded to whole pounds', () => {
  const bill = officialBill(NOV, { amps: 5, kwh: 42.5, area: 'city' });
  assert.equal(bill.energy, Math.round(42.5 * 50382));
  assert.equal(bill.total, 385000 + 2141235);
});

test('officialBill: VAT is added on the whole bill when the operator is registered', () => {
  const bill = officialBill(NOV, { amps: 10, kwh: 120, area: 'city', vat: true, vatRate: 0.11 });
  assert.equal(bill.subtotal, 6730840);
  assert.equal(bill.vat, 740392);
  assert.equal(bill.total, 7471232);
});

test('officialBill: no consumption yet gives the fixed fee only', () => {
  assert.equal(officialBill(NOV, { amps: 10 }).total, 685000);
  assert.equal(officialBill(NOV, { amps: 10, kwh: NaN }).total, 685000);
  assert.equal(officialBill(NOV, { amps: 10, kwh: -3 }).total, 685000);
});

test('compareBill: over, under and matching within rounding', () => {
  const official = 6730840;
  assert.equal(compareBill(official, 8000000).status, 'over');
  assert.equal(compareBill(official, 8000000).diff, 1269160);
  assert.ok(Math.abs(compareBill(official, 8000000).ratio - 0.18856) < 0.0001);
  assert.equal(compareBill(official, 6000000).status, 'under');
  assert.equal(compareBill(official, official).status, 'ok');
  // Rounded up to the next dollar: about 86,000 LBP more, still above the 1% allowance.
  assert.equal(compareBill(official, official + 67308).status, 'ok');
  assert.equal(compareBill(official, official + 67309).status, 'over');
  assert.equal(compareBill(official, official - 67309).status, 'under');
});

test('compareBill: small bills get the fixed 50,000 LBP allowance', () => {
  const official = 1392640;
  assert.equal(compareBill(official, official + 50000).status, 'ok');
  assert.equal(compareBill(official, official + 50001).status, 'over');
});

test('impliedKwh: what a flat amount pays for at the official tariff', () => {
  const kwh = impliedKwh(NOV, { amps: 10, area: 'city', chargedLbp: 6730840 });
  assert.ok(Math.abs(kwh - 120) < 1e-9);
  const withVat = impliedKwh(NOV, { amps: 10, area: 'city', vat: true, vatRate: 0.11, chargedLbp: 7471232 });
  assert.ok(Math.abs(withVat - 120) < 0.001);
  assert.ok(impliedKwh(NOV, { amps: 10, area: 'city', chargedLbp: 500000 }) < 0);
});

test('effectiveKwhPrice: the price per kWh actually paid', () => {
  const price = effectiveKwhPrice(NOV, { amps: 10, kwh: 120, chargedLbp: 8000000 });
  assert.ok(Math.abs(price - (8000000 - 685000) / 120) < 1e-9);
  assert.ok(Number.isNaN(effectiveKwhPrice(NOV, { amps: 10, kwh: 0, chargedLbp: 8000000 })));
});

test('currency conversion uses the monthly rate', () => {
  assert.ok(Math.abs(lbpToUsd(6730840, 89700) - 75.0372) < 0.0001);
  assert.equal(usdToLbp(75, 89700), 6727500);
  assert.equal(usdToLbp(75.04, 89700), 6731088);
});

test('month helpers', () => {
  assert.deepEqual(sortedMonths(DATA).map((m) => m.month), ['2026-11', '2026-10']);
  assert.deepEqual(DATA.months.map((m) => m.month), ['2026-10', '2026-11'], 'input is left untouched');
  assert.equal(latestTariff(DATA).month, '2026-11');
  assert.equal(findTariff(DATA, '2026-10').kwhCity, 40000);
  assert.equal(findTariff(DATA, '2020-01'), null);
  assert.equal(previousMonth('2026-11'), '2026-10');
  assert.equal(previousMonth('2026-01'), '2025-12');
});

test('evaluateEntry recomputes a saved bill from the tariff data', () => {
  const entry = { month: '2026-11', amps: 10, kwh: 120, area: 'city', vat: false, chargedLbp: 8000000, officialLbp: 1, usdRate: 1 };
  const ev = evaluateEntry(DATA, entry);
  assert.equal(ev.official, 6730840);
  assert.equal(ev.usdRate, 89700);
  assert.equal(ev.comparison.status, 'over');
});

test('evaluateEntry falls back to stored amounts when the month is gone', () => {
  const entry = { month: '2019-01', amps: 10, kwh: 120, area: 'city', vat: false, chargedLbp: null, officialLbp: 111, usdRate: 1500 };
  const ev = evaluateEntry(DATA, entry);
  assert.equal(ev.official, 111);
  assert.equal(ev.usdRate, 1500);
  assert.equal(ev.chargedLbp, null);
  assert.equal(ev.comparison, null);
});

test('summarizeHistory only compares bills that have a charged amount', () => {
  const entries = [
    { month: '2026-11', amps: 10, kwh: 120, area: 'city', vat: false, chargedLbp: 8000000 },
    { month: '2026-10', amps: 10, kwh: 100, area: 'city', vat: false, chargedLbp: null },
  ];
  const sum = summarizeHistory(DATA, entries);
  assert.equal(sum.count, 2);
  assert.equal(sum.compared, 1);
  assert.equal(sum.kwh, 220);
  assert.equal(sum.paidLbp, 8000000);
  assert.equal(sum.officialLbp, 6730840);
  assert.equal(sum.diffLbp, 1269160);
  assert.ok(Math.abs(sum.diffUsd - 1269160 / 89700) < 1e-9);
});

test('summarizeHistory of nothing is all zeros', () => {
  const sum = summarizeHistory(DATA, []);
  assert.equal(sum.count, 0);
  assert.equal(sum.diffLbp, 0);
  assert.equal(sum.diffUsd, 0);
});

test('formatting uses Western digits and grouping', () => {
  assert.equal(formatInt(6730840), '6,730,840');
  assert.equal(formatInt(6730839.6), '6,730,840');
  assert.equal(formatUsd(75.0372), '75.04');
  assert.equal(formatUsd(1200), '1,200.00');
  assert.equal(formatQty(120), '120');
  assert.equal(formatQty(120.456), '120.46');
  assert.equal(formatPercent(0.18856), '18.9');
  assert.equal(formatPercent(-0.05), '5');
});

test('monthIndex lets two months be subtracted across a year end', () => {
  assert.equal(monthIndex('2027-01') - monthIndex('2026-11'), 2);
  assert.equal(monthIndex('2026-11') - monthIndex('2026-11'), 0);
});

test('vatRateFor prefers the rate set on a month', () => {
  assert.equal(vatRateFor(DATA, NOV), 0.11);
  assert.equal(vatRateFor(DATA, { ...NOV, vatRate: 0.12 }), 0.12);
  assert.equal(vatRateFor(DATA, null), 0.11);
});

test('evaluateEntry uses the VAT rate of the bill month', () => {
  const data = { vatRate: 0.11, months: [OCT, { ...NOV, vatRate: 0.12 }] };
  const entry = { month: '2026-11', amps: 10, kwh: 120, area: 'city', vat: true, chargedLbp: null };
  assert.equal(evaluateEntry(data, entry).official, 6730840 + Math.round(6730840 * 0.12));
});

test('isStale waits until the next tariff should be out', () => {
  // Latest month in DATA is November 2026; its successor is due by the first days of January.
  assert.equal(isStale(DATA, new Date(2026, 10, 28)), false);
  assert.equal(isStale(DATA, new Date(2026, 11, 9)), false);
  assert.equal(isStale(DATA, new Date(2027, 0, 2)), false);
  assert.equal(isStale(DATA, new Date(2027, 0, 3)), true);
  assert.equal(isStale(DATA, new Date(2027, 1, 1)), true);
  assert.equal(isStale({ vatRate: 0.11, months: [] }, new Date(2027, 1, 1)), false);
});
