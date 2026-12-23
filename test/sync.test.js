'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const S = require('../js/sync.js');

class FakeStorage {
  constructor(o = {}) { this.m = new Map(Object.entries(o)); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const U = 'user-1';

test('snapshot keeps progress keys only', () => {
  const st = new FakeStorage({ 'nodewise:q1': '{"ok":1}', 'nodewise:exam': 'x', 'nodewise:examStart': '1', 'other:a': '1', 'nodewise-auth': 'tok', 'nodewise-sync': '{}' });
  assert.deepStrictEqual(S.snapshot(st), { 'nodewise:q1': '{"ok":1}' });
});

test('fingerprint does not depend on insertion order', () => {
  const a = S.snapshot(new FakeStorage({ 'nodewise:a': '1', 'nodewise:b': '2' }));
  const b = S.snapshot(new FakeStorage({ 'nodewise:b': '2', 'nodewise:a': '1' }));
  assert.strictEqual(S.fingerprint(a), S.fingerprint(b));
  assert.notStrictEqual(S.fingerprint(a), S.fingerprint({ 'nodewise:a': '1' }));
});

test('decide: first sign-in', () => {
  const local = { 'nodewise:a': '1' }, cloud = { 'nodewise:b': '2' };
  assert.strictEqual(S.decide({}, null, null, U), 'none');
  assert.strictEqual(S.decide(local, null, null, U), 'push');
  assert.strictEqual(S.decide({}, null, { data: cloud, updated_at: 't1' }, U), 'pull');
  assert.strictEqual(S.decide(local, null, { data: {}, updated_at: 't1' }, U), 'push');
  assert.strictEqual(S.decide(local, null, { data: local, updated_at: 't1' }, U), 'none');
  assert.strictEqual(S.decide(local, null, { data: cloud, updated_at: 't1' }, U), 'ask');
});

test('decide: after a sync, only the side that changed wins', () => {
  const base = { 'nodewise:a': '1' };
  const meta = { user: U, base: S.fingerprint(base), at: 't1' };
  const newer = { 'nodewise:a': '2' };
  assert.strictEqual(S.decide(base, meta, { data: base, updated_at: 't1' }, U), 'none');
  assert.strictEqual(S.decide(newer, meta, { data: base, updated_at: 't1' }, U), 'push');
  assert.strictEqual(S.decide(base, meta, { data: newer, updated_at: 't2' }, U), 'pull');
  assert.strictEqual(S.decide(newer, meta, { data: { 'nodewise:a': '3' }, updated_at: 't2' }, U), 'ask');
});

test('decide: memory of another account is ignored', () => {
  const local = { 'nodewise:a': '1' };
  const meta = { user: 'someone-else', base: S.fingerprint(local), at: 't1' };
  assert.strictEqual(S.decide(local, meta, { data: { 'nodewise:a': '9' }, updated_at: 't1' }, U), 'ask');
});

test('apply replaces progress, keeps session and other keys, ignores junk', () => {
  const st = new FakeStorage({ 'nodewise:old': '1', 'nodewise:exam': 'keep', 'other:x': 'keep' });
  S.apply(st, { 'nodewise:new': '2', 'evil:key': 'x', 'nodewise:exam': 'overwrite?', 'nodewise:num': 5 });
  assert.deepStrictEqual(Object.fromEntries(st.m), { 'nodewise:exam': 'keep', 'other:x': 'keep', 'nodewise:new': '2' });
});

test('sync config is off, or a Supabase project URL with a public key (never a secret one)', () => {
  const src = fs.readFileSync(path.join(__dirname, '../js/sync.js'), 'utf8');
  const url = src.match(/const SUPABASE_URL = '([^']*)';/), key = src.match(/const SUPABASE_KEY = '([^']*)';/);
  assert.ok(url && key, 'config constants not found');
  if (!url[1] && !key[1]) return;
  assert.match(url[1], /^https:\/\/[a-z0-9]{20}\.supabase\.co$/, 'unexpected URL');
  const k = key[1];
  assert.ok(!/^sb_secret_/.test(k), 'a secret key must never be in the site');
  if (/^sb_publishable_/.test(k)) return;
  const parts = k.split('.');
  assert.strictEqual(parts.length, 3, 'key is neither a publishable key nor a JWT');
  const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  assert.strictEqual(payload.role, 'anon', 'only the anon key may be in the site, got role ' + payload.role);
});

test('no secret-looking Supabase key anywhere in the repo', () => {
  const hits = [];
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
    if (['node_modules', '.git', 'vendor'].includes(e.name)) return;
    const p = path.join(d, e.name);
    if (e.isDirectory()) return walk(p);
    const s = fs.readFileSync(p, 'utf8');
    if (/sb_secret_[A-Za-z0-9_-]{8}|"role"\s*:\s*"service_role"|service_role_key\s*=/.test(s)) hits.push(path.relative(path.join(__dirname, '..'), p));
  });
  walk(path.join(__dirname, '..'));
  assert.deepStrictEqual(hits.filter(h => h !== 'test/sync.test.js'), []);
});
