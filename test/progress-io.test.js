// Behaviour of js/progress-io.js. While TODO is set, failures here are reported
// as "todo" and do not fail `npm test`. Set TODO = false once your code passes.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../js/progress-io.js');

const TODO = 'progress export/import is not written yet';
const t = (name, fn) => test(name, { todo: TODO || false }, fn);

// A minimal in-memory stand-in for window.localStorage.
class FakeStorage {
  constructor(init = {}) { this.m = new Map(Object.entries(init)); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  dump() { return Object.fromEntries([...this.m].sort()); }
}
const rec = (at, best) => JSON.stringify({ at, best, code: {} });
const NOW = new Date('2026-01-02T03:04:05Z');

t('export then import into an empty browser gives the same progress', () => {
  const a = new FakeStorage({ 'nodewise:q:il-pushFront': rec(5, 100), 'nodewise:lab': '2', 'nodewise:learn-done': '["a"]' });
  const b = new FakeStorage();
  const r = P.importProgress(b, P.exportProgress(a, NOW));
  assert.deepEqual(b.dump(), a.dump());
  assert.deepEqual(r, { imported: 3, skipped: 0 });
});

t('export has the header and leaves out other sites and session keys', () => {
  const a = new FakeStorage({ 'nodewise:lab': '1', 'nodewise:exam': 'true', 'nodewise:examStart': '123', 'other-site': 'x' });
  const out = JSON.parse(P.exportProgress(a, NOW));
  assert.equal(out.format, P.FORMAT);
  assert.equal(out.version, P.VERSION);
  assert.equal(out.exportedAt, NOW.toISOString());
  assert.deepEqual(out.items, { lab: '1' });
});

t('import refuses files that are not a usable export, and changes nothing', () => {
  const b = new FakeStorage({ 'nodewise:lab': '1' });
  const before = b.dump();
  const bad = [
    'not json',
    JSON.stringify({ format: 'something-else', version: 1, items: {} }),
    JSON.stringify({ format: P.FORMAT, version: P.VERSION + 1, items: {} }),
    JSON.stringify({ format: P.FORMAT, version: P.VERSION, items: [] }),
    'x'.repeat(P.MAX_CHARS + 1),
  ];
  for (const text of bad) {
    assert.throws(() => P.importProgress(b, text), Error);
    assert.deepEqual(b.dump(), before);
  }
});

t('merge keeps the newer question record', () => {
  const b = new FakeStorage({ 'nodewise:q:x': rec(10, 40), 'nodewise:q:y': rec(10, 40) });
  const file = JSON.stringify({ format: P.FORMAT, version: P.VERSION, items: { 'q:x': rec(20, 100), 'q:y': rec(5, 100) } });
  P.importProgress(b, file);
  assert.equal(JSON.parse(b.getItem('nodewise:q:x')).best, 100);
  assert.equal(JSON.parse(b.getItem('nodewise:q:y')).best, 40);
});

t('replace removes progress that is not in the file', () => {
  const b = new FakeStorage({ 'nodewise:q:old': rec(1, 100), 'other-site': 'keep me' });
  const file = JSON.stringify({ format: P.FORMAT, version: P.VERSION, items: { lab: '3' } });
  P.importProgress(b, file, { mode: 'replace' });
  assert.deepEqual(b.dump(), { 'nodewise:lab': '3', 'other-site': 'keep me' });
});

t('bad items are skipped and counted, good ones still load', () => {
  const b = new FakeStorage();
  const file = JSON.stringify({ format: P.FORMAT, version: P.VERSION, items: {
    lab: '2', 'q:a': '{broken', exam: 'true', 'q:b': 42, ['__proto__']: '1',
  } });
  const r = P.importProgress(b, file);
  assert.deepEqual(b.dump(), { 'nodewise:lab': '2' });
  assert.deepEqual(r, { imported: 1, skipped: 4 });
});
