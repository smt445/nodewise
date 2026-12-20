// Loads the browser scripts (classic, shared global scope) into one Node vm context.
// Order matters: it is the same order as the <script> tags in index.html.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ENGINE = ['js/engine/parser.js', 'js/engine/typecheck.js', 'js/engine/interp.js', 'js/engine/grader.js'];
const CONTENT = ['js/content/bank.js'];
const EXPOSE = 'globalThis.__api = { Interp, CppError, runTest, evaluate, normOut, loadFiles, SUPPORT,'
  + ' BANK: typeof BANK !== "undefined" ? BANK : [], FAMILIES: typeof FAMILIES !== "undefined" ? FAMILIES : [],'
  + ' EXPECTED: typeof EXPECTED !== "undefined" ? EXPECTED : {} };';
function load({ content = true, expected = true } = {}) {
  const files = ENGINE.concat(content ? CONTENT : []).concat(content && expected ? ['js/content/expected.js'] : []);
  const src = files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n') + '\n;' + EXPOSE;
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'bundle.js', timeout: 60000 });
  return ctx.__api;
}
// code map with the reference solution in every editable file
function refCode(q) { const c = {}; for (const f of q.files) if (!f.locked) c[f.name] = f.solution; return c; }
module.exports = { load, refCode, ROOT };
