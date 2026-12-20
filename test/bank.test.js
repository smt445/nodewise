// Every question in the bank must be self-consistent:
// the reference solution passes its own tests, and every "find the bug" starter fails at least one.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, refCode } = require('../tools/load');
const api = load();
for (const q of api.BANK) q.tests.forEach((t, i) => { t.expected = (api.EXPECTED[q.id] || [])[i]; });
const starterCode = q => { const c = {}; for (const f of q.files) if (!f.locked) c[f.name] = f.starter; return c; };

test('ids are unique and every question belongs to a family', () => {
  const ids = new Set(), fams = new Set(api.FAMILIES.map(f => f.id));
  for (const q of api.BANK) {
    assert.ok(!ids.has(q.id), 'duplicate id ' + q.id); ids.add(q.id);
    assert.ok(fams.has(q.fam), `${q.id}: unknown family ${q.fam}`);
    assert.ok(q.tests && q.tests.length, `${q.id}: no tests`);
    assert.ok(q.files.some(f => !f.locked), `${q.id}: no editable file`);
  }
});
test('expected.js is in sync with the bank (run tools/gen-expected.js)', () => {
  for (const q of api.BANK) assert.strictEqual((api.EXPECTED[q.id] || []).length, q.tests.length, q.id);
});
test('every reference solution gets 100', () => {
  const bad = [];
  for (const q of api.BANK) { if (q.type === 'bugfix') continue; const r = api.evaluate(q, refCode(q)); if (r.compile || r.grade !== 100) bad.push(`${q.id}: ${r.compile ? 'compile ' + r.compile.msg : 'grade ' + r.grade}`); }
  assert.deepStrictEqual(bad, []);
});
test('every bug question: the fix passes, the starter fails at least one test', () => {
  const bad = [];
  for (const q of api.BANK.filter(x => x.type === 'bugfix')) {
    const fixed = api.evaluate(q, refCode(q)), broken = api.evaluate(q, starterCode(q));
    if (fixed.compile || fixed.grade !== 100) bad.push(q.id + ': fix does not pass');
    if (!broken.compile && broken.grade === 100) bad.push(q.id + ': starter already passes');
  }
  assert.deepStrictEqual(bad, []);
});
test('every bug question points at the right lines ("Is it this line?")', () => {
  const bad = [];
  for (const q of api.BANK.filter(x => x.type === 'bugfix')) {
    const f = q.files.find(x => x.name === q.bug.file);
    const S = f.starter.split('\n'), R = f.solution.split('\n'), fix = q.bug.fix.map(x => x.trim());
    if (q.bug.missing) { if ((R[q.bug.acc[0]] || '').trim() !== fix[0]) bad.push(q.id); }
    else if (!q.bug.acc.every((n, k) => (R[n - 1] || '').trim() === fix[k] && S[n - 1] !== R[n - 1])) bad.push(q.id);
  }
  assert.deepStrictEqual(bad, []);
});
