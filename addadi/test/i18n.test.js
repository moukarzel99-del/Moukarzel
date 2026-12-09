// Keeps the Arabic and English texts in step with each other and with the
// screens that use them.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { LANGS, keyPaths, placeholders, createTranslator, monthLabel, monthShort, dateLabel } from '../js/i18n.js';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

// Keys that the screens build at run time, such as `nav.${tab}`.
const DYNAMIC = ['nav.', 'share.', 'area.network.', 'area.density.'];

test('both languages have exactly the same keys', () => {
  assert.deepEqual(keyPaths('en'), keyPaths('ar'));
});

test('each text uses the same placeholders in both languages', () => {
  for (const key of keyPaths('ar')) {
    assert.deepEqual(placeholders('en', key), placeholders('ar', key), `placeholders differ for "${key}"`);
  }
});

test('no text is empty', () => {
  for (const lang of LANGS) {
    const t = createTranslator(lang);
    for (const key of keyPaths(lang)) assert.ok(t(key).trim().length > 0, `${lang}: "${key}" is empty`);
  }
});

test('every key the screens ask for exists', () => {
  const known = new Set(keyPaths('ar'));
  const asked = [...app.matchAll(/\bt\(\s*'([A-Za-z0-9_.]+)'/g)].map((match) => match[1]);
  assert.ok(asked.length > 50, 'the scan found too few keys to be trusted');
  for (const key of asked) assert.ok(known.has(key), `app.js asks for "${key}", which i18n.js does not have`);
});

test('every key is used by a screen', () => {
  for (const key of keyPaths('ar')) {
    const used = app.includes(`'${key}'`) || DYNAMIC.some((prefix) => key.startsWith(prefix));
    assert.ok(used, `"${key}" is in i18n.js but no screen uses it`);
  }
});

test('a missing key comes back as the key itself, and placeholders are filled', () => {
  const t = createTranslator('en');
  assert.equal(t('no.such.key'), 'no.such.key');
  assert.equal(t('amps.option', { n: 25 }), '25 A');
  assert.equal(createTranslator('ar')('amps.option', { n: 25 }), '25 أمبير');
});

test('months are named the Lebanese way in Arabic', () => {
  assert.equal(monthLabel('2026-11', 'ar'), 'تشرين الثاني 2026');
  assert.equal(monthLabel('2025-12', 'ar'), 'كانون الأول 2025');
  assert.equal(monthLabel('2026-11', 'en'), 'November 2026');
  assert.equal(monthShort('2026-01', 'ar'), 'ك2');
  assert.equal(monthShort('2026-01', 'en'), 'Jan');
  assert.equal(dateLabel('2026-12-09', 'ar'), '9 كانون الأول 2026');
  assert.equal(dateLabel('2026-12-09', 'en'), '9 December 2026');
});
