// Keeps the question bank original: no exam or assignment labels, no copied-material markers,
// and no third-party requests. Scans every shipped text file.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['node_modules', '.git', 'vendor', 'test']);
const EXT = /\.(html|css|js|json|md|txt|yml)$/;
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    if (SKIP.has(d.name)) return [];
    const p = path.join(dir, d.name);
    return d.isDirectory() ? files(p) : EXT.test(d.name) && d.name !== 'package-lock.json' ? [p] : [];
  });
}
// [label, pattern]
const FORBIDDEN = [
  ['assignment / exam names', /\bPA ?[1-9]\b|\bHW ?[1-9]\b|\bMT ?[12]\b|Lab (Quiz|Exam)|\blab exam\b|\bmidterm\b|\bfinal exam\b|\bold exams?\b|\breal exam\b|\bprelim\b|\bWorksheet\b|\bLab ?\d\b|\bQuiz\b/i],
  ['question numbers', /\bQ\d+\b/],
  ['assignment ids', /['"`](pa|hw|mt|lab)\d/i],
  ['course material', /\bhandout\b|\bcourse (files|lab|solution|handout)s?\b|\bthe course'?s?\b|\blecture notes?\b|\bslides? \d/i],
];
test('no exam or assignment markers in shipped files', () => {
  const hits = [];
  for (const f of files(ROOT)) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => { for (const [label, re] of FORBIDDEN) { const m = l.match(re); if (m) hits.push(`${path.relative(ROOT, f)}:${i + 1} [${label}] "${m[0]}"`); } });
  }
  assert.deepStrictEqual(hits, [], `${hits.length} hit(s):\n` + hits.slice(0, 80).join('\n'));
});
// Navigation links (<a href>) are fine; anything the page would load or send is not.
const REQUEST = [
  /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|claude\.use/,
  /<(script|link|img|iframe|source|video|audio)\b[^>]*\b(src|href)\s*=\s*["']?(https?:)?\/\//i,
  /url\(\s*["']?(https?:)?\/\//i,
  /@import\s+(url\()?\s*["']?(https?:)?\/\//i,
  /import\(\s*["']https?:/,
];
test('no third-party requests in the page (links are fine)', () => {
  const hits = [];
  for (const f of files(ROOT).filter(f => /\.(html|css|js)$/.test(f))) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
      for (const re of REQUEST) { const m = l.match(re); if (m) hits.push(`${path.relative(ROOT, f)}:${i + 1}: ${m[0]}`); }
    });
  }
  assert.deepStrictEqual(hits, []);
});
test('the page-view counter is off, or points at a GoatCounter count endpoint', () => {
  const s = fs.readFileSync(path.join(ROOT, 'js/counter.js'), 'utf8');
  const m = s.match(/const ENDPOINT = '([^']*)';/);
  assert.ok(m, 'ENDPOINT constant not found');
  assert.ok(m[1] === '' || /^https:\/\/[a-z0-9-]+\.goatcounter\.com\/count$/.test(m[1]), 'unexpected endpoint: ' + m[1]);
});
