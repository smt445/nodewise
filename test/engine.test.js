// Unit tests for the C++ interpreter and the grader on tiny hand-written programs.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('../tools/load');
const api = load({ content: false });

// one-file question: the student's file is everything, the test is a main() body
function Q1(src, tests, extra = {}) {
  return Object.assign({ id: 't', files: [{ name: 'main.h', starter: src, solution: src }], tests, support: 'none' }, extra);
}
const run = (src, body, extra) => api.runTest(Q1(src, []), { 'main.h': src }, { name: 't', code: body }, extra);

test('prints with cout and evaluates expressions', () => {
  const r = run('#include <iostream>\nusing namespace std;\nint sq(int x) { return x * x; }\n', '    cout << sq(7) << " " << (17 / 5) << " " << (17 % 5) << endl;');
  assert.strictEqual(r.status, 'pass');
  assert.strictEqual(r.output, '49 3 2\n');
});
test('recursion and pointers', () => {
  const src = `#include <iostream>
using namespace std;
struct N { int v; N* next; N(int x, N* n = nullptr) : v(x), next(n) {} };
int sum(N* p) { return p == nullptr ? 0 : p->v + sum(p->next); }
`;
  const r = run(src, '    N* a = new N(1, new N(2, new N(3)));\n    cout << sum(a) << endl;\n    while (a) { N* t = a->next; delete a; a = t; }');
  assert.strictEqual(r.status, 'pass');
  assert.strictEqual(r.output, '6\n');
  assert.ok(!r.leak, 'no leak expected');
});
test('reports a memory leak', () => {
  const src = 'struct N { int v; N* next; };\n';
  const r = run(src, '    N* a = new N;\n    a->v = 1; a->next = nullptr;');
  assert.ok(r.leak, 'leak report expected');
  assert.match(r.leak, /definitely lost/);
});
test('null dereference is a crash, not a JS error', () => {
  const src = 'struct N { int v; N* next; };\n';
  const r = run(src, '    N* p = nullptr;\n    p->v = 3;');
  assert.strictEqual(r.status, 'crash');
});
test('an endless loop hits the step limit', () => {
  const r = run('', '    int i = 0;\n    while (true) i++;');
  assert.strictEqual(r.status, 'timeout');
});
test('compile errors carry a file and a line', () => {
  const q = Q1('int f() { return undefinedName; }\n', [{ name: 'a', code: '    cout << f() << endl;' }]);
  const r = api.evaluate(q, { 'main.h': q.files[0].starter });
  assert.ok(r.compile, 'compile error expected');
  assert.strictEqual(r.compile.file, 'main.h');
  assert.strictEqual(r.compile.line, 1);
});
test('a missing semicolon is reported like g++ does', () => {
  const q = Q1('int f() {\n    return 1\n}\n', [{ name: 'a', code: '    cout << f() << endl;' }]);
  const r = api.evaluate(q, { 'main.h': q.files[0].starter });
  assert.ok(r.compile);
  assert.match(r.compile.msg, /expected ';'/);
});
test('evaluate grades by passed tests', () => {
  const src = 'int twice(int x) { return x + x; }\n';
  const q = Q1(src, [{ name: 'a', code: '    cout << twice(2) << endl;', expected: '4\n' }, { name: 'b', code: '    cout << twice(3) << endl;', expected: '7\n' }]);
  const r = api.evaluate(q, { 'main.h': src });
  assert.strictEqual(r.passed, 1);
  assert.strictEqual(r.grade, 50);
});
test('normOut ignores trailing spaces and blank lines', () => {
  assert.strictEqual(api.normOut('a  \r\nb\n\n'), api.normOut('a\nb'));
});
