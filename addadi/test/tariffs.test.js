// Guards the monthly data file against typing mistakes.
// Run `npm test` after every tariff update.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../data/tariffs.json', import.meta.url), 'utf8'));

test('the file has the expected top-level fields', () => {
  assert.equal(data.schema, 1);
  assert.match(data.updatedOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(data.ministryUrl, /^https:\/\//);
  assert.ok(data.vatRate > 0 && data.vatRate < 0.3);
  assert.ok(Array.isArray(data.months) && data.months.length > 0);
});

test('complaint channels and the invoice source are filled in', () => {
  assert.match(data.complaints.hotline, /^\d{3,8}$/);
  assert.match(data.complaints.platformUrl, /^https:\/\//);
  assert.match(data.complaints.sourceUrl, /^https:\/\//);
  assert.ok(data.complaints.appName.length > 0);
  assert.match(data.invoiceSource.url, /^https:\/\//);
  assert.match(data.invoiceSource.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(data.invoiceSource.ar.length > 0 && data.invoiceSource.en.length > 0);
});

test('every month is complete and plausible', () => {
  for (const m of data.months) {
    const label = `month ${m.month}`;
    assert.match(m.month, /^\d{4}-(0[1-9]|1[0-2])$/, label);
    for (const field of ['kwhCity', 'kwhExtended', 'fixed5', 'fixed10', 'extraPer5A', 'usdRate']) {
      assert.ok(Number.isInteger(m[field]) && m[field] > 0, `${label}: ${field} must be a positive whole number`);
    }
    assert.ok(m.kwhCity > 5000 && m.kwhCity < 500000, `${label}: kwhCity looks wrong`);
    assert.ok(m.fixed10 > m.fixed5, `${label}: the 10A fee must be above the 5A fee`);
    assert.ok(m.usdRate > 10000 && m.usdRate < 1000000, `${label}: usdRate looks wrong`);
    if (m.diesel20L != null) assert.ok(Number.isInteger(m.diesel20L) && m.diesel20L > 0, `${label}: diesel20L`);
    if (m.vatRate != null) assert.ok(m.vatRate > 0 && m.vatRate < 0.3, `${label}: vatRate`);
    assert.ok(['density', 'network'].includes(m.areaRule), `${label}: areaRule must be "density" or "network"`);
    assert.match(m.publishedOn, /^\d{4}-\d{2}-\d{2}$/, `${label}: publishedOn`);
    assert.match(m.source.url, /^https:\/\/[\x21-\x7e]+$/, `${label}: source url must be https and percent-encoded`);
    assert.ok(m.source.ar.length > 0 && m.source.en.length > 0, `${label}: source name in both languages`);
  }
});

test('the higher rate is the city rate plus 10%, as the ministry publishes it', () => {
  // If the ministry ever changes this rule, update the app text and this test.
  for (const m of data.months) {
    const expected = m.kwhCity * 1.1;
    assert.ok(Math.abs(m.kwhExtended - expected) <= 1, `month ${m.month}: ${m.kwhExtended} is not ${m.kwhCity} + 10%`);
  }
});

test('months are unique and have no gap between the first and the last', () => {
  const keys = data.months.map((m) => m.month).sort();
  assert.equal(new Set(keys).size, keys.length);
  const index = (key) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5)) - 1;
  for (let i = 1; i < keys.length; i += 1) {
    assert.equal(index(keys[i]) - index(keys[i - 1]), 1, `a month is missing between ${keys[i - 1]} and ${keys[i]}`);
  }
});

test('the file is not older than its newest statement', () => {
  const newest = data.months.map((m) => m.publishedOn).sort().pop();
  assert.ok(data.updatedOn >= newest, 'updatedOn must be on or after the newest publishedOn');
});
