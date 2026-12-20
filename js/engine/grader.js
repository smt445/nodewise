// ============================================================
//  Auto-grader: each test is a tester.cpp main(); output + memcheck
// ============================================================
const STD_EXC_NAMES = new Set(['exception', 'runtime_error', 'logic_error', 'out_of_range', 'invalid_argument', 'length_error', 'domain_error', 'range_error', 'overflow_error', 'underflow_error']);
{ const oc = Interp.prototype.copyObj; Interp.prototype.copyObj = function (src, opts) { const r = oc.call(this, src, opts); if (src && src.excMsg !== undefined && r && r !== src) r.excMsg = src.excMsg; return r; }; }
const SUPPORT = {
  none: '',
  node: String.raw`
template <class T>
Node<T>* makeList(const T a[], int n) {
    Node<T>* head = nullptr;
    for (int i = n - 1; i >= 0; i--) { Node<T>* t = new Node<T>; t->data = a[i]; t->next = head; head = t; }
    return head;
}
template <class T>
void printList(Node<T>* p) {
    while (p != nullptr) { cout << p->data << " -> "; p = p->next; }
    cout << "NULL" << endl;
}
template <class T>
void freeList(Node<T>* p) {
    while (p != nullptr) { Node<T>* t = p->next; delete p; p = t; }
}
`,
  adt: String.raw`
template <class T>
void printStack(Stack<T> s) {
    Stack<T> t;
    while (!s.isEmpty()) t.push(s.pop());
    cout << "[bottom]";
    while (!t.isEmpty()) cout << " " << t.pop();
    cout << " [top]" << endl;
}
template <class T>
void printQueue(Queue<T> q) {
    cout << "[front]";
    while (!q.isEmpty()) cout << " " << q.dequeue();
    cout << " [back]" << endl;
}
`,
};
// Native-only implementation of the restricted ADTs (used to verify expected outputs with g++)
const NATIVE_ADT = String.raw`
class StackException { public: StackException(const string& err) : error(err) {} const char* what() const { return error.c_str(); } string error; };
class QueueException { public: QueueException(const string& err) : error(err) {} const char* what() const { return error.c_str(); } string error; };
template <class T> class Stack { public: Stack() : n(0) {} bool isEmpty() const { return n == 0; } void push(const T& x) { a[n++] = x; }
  T pop() { if (!n) throw StackException("StackException: stack empty on pop"); return a[--n]; }
  T peek() const { if (!n) throw StackException("StackException: stack empty on peek"); return a[n - 1]; } private: T a[200]; int n; };
template <class T> class Queue { public: Queue() : f(0), n(0) {} bool isEmpty() const { return n == 0; } void enqueue(const T& x) { a[(f + n++) % 200] = x; }
  T dequeue() { if (!n) throw QueueException("QueueException: queue empty on dequeue"); T v = a[f]; f = (f + 1) % 200; n--; return v; }
  T peek() const { if (!n) throw QueueException("QueueException: queue empty on peek"); return a[f]; } private: T a[200]; int f, n; };
`;

function sizeOfRec(I, r) {
  if (r.kind === 'arr') { const per = r.cls === 'char' || r.cls === 'bool' ? 1 : (r.cls === 'int' ? 4 : 8); return Math.max(1, r.cells.length) * per; }
  if (r.kind === 'adt') return 24;
  if (r.kind !== 'obj') return 8;
  const c = I.classes.get(r.cls); if (!c) return 16;
  let sz = 0;
  for (const f of c.fields) { const t = I.resolveType(f.type); sz += t.ptr ? 8 : (t.base === 'string' ? 32 : t.base === 'double' ? 8 : t.base === 'char' || t.base === 'bool' ? 1 : (I.isClassType(t) ? 16 : 4)); }
  return Math.max(8, Math.ceil(sz / 8) * 8);
}
function memcheckReport(I, leaks, pid) {
  const P = `==${pid}==`;
  const heap = I.recs.filter(r => r.onHeap);
  const bytes = heap.reduce((a, r) => a + sizeOfRec(I, r), 0);
  const frees = heap.filter(r => r.deleted).length;
  const leakBytes = leaks.reduce((a, r) => a + sizeOfRec(I, r), 0);
  // definitely lost = leaked blocks not pointed to by any other leaked block
  const pointedBy = new Set();
  for (const r of leaks) {
    const vals = [].concat(r.fields ? Object.values(r.fields) : [], r.cells || [], r.items || []);
    for (const v of vals) if (v instanceof Ptr && v.rec !== r) pointedBy.add(v.rec);
  }
  const definite = leaks.filter(r => !pointedBy.has(r)), indirect = leaks.filter(r => pointedBy.has(r));
  const groups = new Map();
  for (const r of definite) {
    const site = r.site || [];
    const key = site.map(s => s.fn + ':' + s.line).join('|');
    // include the indirectly lost blocks hanging off this block
    let ind = 0, indB = 0; const seen = new Set([r]); const st = [r];
    while (st.length) { const x = st.pop(); const vals = [].concat(x.fields ? Object.values(x.fields) : [], x.cells || []); for (const v of vals) if (v instanceof Ptr && indirect.includes(v.rec) && !seen.has(v.rec)) { seen.add(v.rec); st.push(v.rec); ind++; indB += sizeOfRec(I, v.rec); } }
    const g = groups.get(key) || { site, n: 0, b: 0, ind: 0, indB: 0, ids: [] };
    g.n++; g.b += sizeOfRec(I, r); g.ind += ind; g.indB += indB; g.ids.push(r.id); groups.set(key, g);
  }
  const L = [];
  L.push(`${P} Memcheck, a memory error detector`);
  L.push(`${P} Command: ./tester`);
  L.push(`${P} `);
  L.push(`${P} HEAP SUMMARY:`);
  L.push(`${P}     in use at exit: ${leakBytes} bytes in ${leaks.length} blocks`);
  L.push(`${P}   total heap usage: ${heap.length} allocs, ${frees} frees, ${bytes} bytes allocated`);
  L.push(`${P} `);
  let k = 0; const total = groups.size;
  for (const [, g] of groups) {
    k++;
    const extra = g.ind ? `${g.b + g.indB} (${g.b} direct, ${g.indB} indirect) bytes` : `${g.b} bytes`;
    L.push(`${P} ${extra} in ${g.n} blocks are definitely lost in loss record ${k} of ${total}   [nodes ${g.ids.map(i => '#' + i).join(', ')}]`);
    L.push(`${P}    at 0x4846FA3: operator new(unsigned long) (vg_replace_malloc.c:483)`);
    let addr = 0x10a2b1 + k * 0x3c;
    for (const s of g.site.filter(s => s.file !== 'harness')) { L.push(`${P}    by 0x${(addr += 0x91).toString(16).toUpperCase()}: ${s.fn}(...) (${s.file}:${s.line})`); }
    L.push(`${P} `);
  }
  const defB = definite.reduce((a, r) => a + sizeOfRec(I, r), 0), indB = indirect.reduce((a, r) => a + sizeOfRec(I, r), 0);
  L.push(`${P} LEAK SUMMARY:`);
  L.push(`${P}    definitely lost: ${defB} bytes in ${definite.length} blocks`);
  L.push(`${P}    indirectly lost: ${indB} bytes in ${indirect.length} blocks`);
  L.push(`${P}      possibly lost: 0 bytes in 0 blocks`);
  L.push(`${P}    still reachable: 0 bytes in 0 blocks`);
  L.push(`${P}         suppressed: 0 bytes in 0 blocks`);
  L.push(`${P} `);
  L.push(`${P} ERROR SUMMARY: ${groups.size} errors from ${groups.size} contexts (suppressed: 0 from 0)`);
  return L.join('\n');
}

function collectUserFns(I, Q, code) {
  // functions the student wrote: in an editable file and below its TODO line (the given code above it does not count)
  const todo = {};
  if (Q && code) for (const f of Q.files) if (!f.locked) { const L = String(code[f.name] !== undefined ? code[f.name] : f.starter).split('\n'); todo[f.name] = L.findIndex(l => l.includes('======================= TODO')) + 1; }
  const mine = f => I.userFiles.has(f.file) && f.body && !(todo[f.file] > 0 && f.line < todo[f.file]);
  const out = [];
  for (const [, list] of I.funcs) for (const f of list) if (mine(f)) out.push(f);
  for (const [, c] of I.classes) for (const [, list] of c.methods) for (const f of list) if (mine(f)) out.push(f);
  return out;
}
function walkAst(node, cb) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach(n => walkAst(n, cb)); return; }
  if (node.k) cb(node);
  for (const k in node) { if (k === 'line' || k === 'type') continue; const v = node[k]; if (v && typeof v === 'object') walkAst(v, cb); }
}
function staticIssues(I, Q, code) {
  const C = Q.checks || {}; const issues = [];
  let fns = collectUserFns(I, Q, code);
  if (Q.target) fns = fns.filter(f => [].concat(Q.target).includes(f.name));
  if (C.mustRecurse || C.noRecursion) {
    const all = collectUserFns(I, Q, code);
    const rec = all.some(f => { let n = 0; walkAst(f.body, x => { if (x.k === 'call' && (x.f.k === 'id' || (x.f.k === 'mem' && x.f.e.k === 'this')) && (x.f.name === f.name)) n++; }); return n > 0; });
    if (C.mustRecurse && !rec) issues.push('The solution must be recursive (no function calls itself).');
    if (C.noRecursion && rec) issues.push('The solution must NOT be recursive.');
  }
  if (C.noLoops) { let has = false; walkAst(fns.map(f => f.body), n => { if (['while', 'for', 'do'].includes(n.k)) has = true; }); if (has) issues.push('Loops are not allowed in this question.'); }
  if (C.maxDecls !== undefined) {
    let cnt = 0; walkAst(fns.map(f => f.body), n => { if (n.k === 'decl') cnt += n.decls.length; });
    if (cnt > C.maxDecls) issues.push(`At most ${C.maxDecls} local variable(s) may be declared (including the given ones); you declared ${cnt}.`);
  }
  return issues;
}

let PIDSEQ = 31321;
function loadFiles(Q, code) {
  const files = [];
  const ordered = Q.files.filter(f => f.locked).concat(Q.files.filter(f => !f.locked));
  for (const f of ordered) {
    if (f.noload) continue;
    files.push({ src: f.locked ? f.src : (code[f.name] !== undefined ? code[f.name] : f.starter), file: f.name });
  }
  return files;
}
// hashing / graphs: which loop never ends, told by the function it is in (innermost first)
const LAB3_LOOP = [
  [/^(findSlot|put|get|contains|remove)$/, 'a probing loop that never stops. Step with i = (i + 1) % m, stop at an EMPTY slot (a DELETED slot does not stop a search), look at most m slots, and rehash BEFORE the table gets full.'],
  [/^(rehash|nextPrime|isPrime)$/, 'the prime search or the rehash never finishes. nextPrime must move n forward every round; rehash must walk the OLD vector (copy it first) and put its ACTIVE entries into the new, empty table.'],
  [/^(bfsOrder|hops|route|bfs)$/, 'the BFS queue never becomes empty. Mark a vertex as seen when you PUSH it (seen[v] = true right before q.push(v)) and push only vertices that are not seen yet; on a graph with a cycle, an unmarked vertex comes back again and again.'],
  [/^(dfs|dfsOrder|componentCount|sameNetwork|largestNetwork|getComponentCount|onSameComponent)$/, 'the search keeps visiting the same vertices. Mark u as seen at the very start of dfs(u) and visit only neighbours that are not seen; in a BFS, mark when you push.'],
  [/^(shortestDistance|nearestNeighbor|travelTime|dijkstra)$/, "Dijkstra's main loop never ends. Every round pick the closest vertex that is NOT done, mark it done, and stop (break) when no such vertex is left."],
  [/^(topologicalOrder|inDegrees|minSemesters)$/, 'the queue never becomes empty. Push a vertex only at the moment its in-degree drops to 0 (if (--in[v] == 0) q.push(v)); pop one vertex every round.'],
  [/^(buildHeap|getKthLargestVertex|siftDown|heapify|percolateDown)$/, 'the sift-down loop never ends. Every round move i down to the LARGER child (i = child) and stop when i has no child or is already at least as large as its children.'],
];
function projLoopHint(fns, Q) {
  const chain = Q && Q.id === 'proj-chain' && (fns || []).find(n => /^(put|get|remove|rehash|contains)$/.test(n));
  if (chain) return `most likely an infinite loop in ${chain}(): a walk over a bucket never reaches chain.end(). Move the iterator every round (++it), never use it again after chain.erase(it) (return at once), and in rehash() walk a COPY of the old buckets, not the vector you are filling.`;
  for (const n of fns || []) for (const [re, t] of LAB3_LOOP) if (re.test(n)) return `most likely an infinite loop in ${n}(): ${t}`;
  return 'most likely an infinite loop: a loop condition never becomes false. Check that every loop variable moves each round and that a vertex / slot is marked before it can come back.';
}
function runTest(Q, code, T, opts = {}) {
  const res = { name: T.name, status: 'pass', output: '', issues: [], trace: [], meta: null };
  const I = new Interp({ stepLimit: Q.stepLimit || 40000, maxTrace: opts.maxTrace || Q.maxTrace || 2500 });
  I.userFiles = new Set(Q.files.filter(f => !f.locked).map(f => f.name));
  I.adtExc = Q.support === 'adt';
  if (Q.target) I.targets = new Set([].concat(Q.target));
  if (opts.asReference) I.userFiles = new Set(['__none__']);
  const files = loadFiles(Q, code);
  files.push({ src: SUPPORT[Q.support || 'none'], file: 'support.h' });
  files.push({ src: opts.rawTester !== undefined ? opts.rawTester : 'int main() {\n' + T.code + '\n    return 0;\n}\n', file: 'tester.cpp' });
  try { I.load(files); }
  catch (e) { if (e instanceof CppError) { res.status = 'compile'; res.compile = { file: e.file, line: e.line, msg: e.message }; return res; } throw e; }
  res.meta = I.classMeta();
  I.record = !opts.asReference;
  I.stats.adt = { Stack: 0, Queue: 0 };
  let crashed = null;
  try { I.callFreeByName('main', []); }
  catch (e) {
    if (e instanceof ThrowSig) {
      const v = e.v; let cls = v instanceof Rec ? v.cls : 'exception', what = '';
      if (v instanceof Rec && v.kind === 'exc') what = v.msg;
      else if (v instanceof Rec && v.kind === 'obj' && v.excMsg !== undefined && !I.findMethod(v.cls, 'what', 0, 0, true)) what = v.excMsg;
      else if (v instanceof Rec && v.kind === 'obj') { try { const m = I.findMethod(v.cls, 'what', 0, 0, true); if (m) what = I.str(I.invoke(m, v, [], 0)); } catch (z) { } }
      I.out += `terminate called after throwing an instance of '${cls}'\n` + (what ? `  what():  ${what}\n` : '');
      crashed = { kind: 'exception', msg: `Uncaught exception: ${cls}${what ? ' (' + what + ')' : ''}`, line: e.line, file: I.curFile() };
      I.snapError({ message: crashed.msg, line: e.line, kind: 'exception' });
    } else if (e instanceof CppError) {
      crashed = { kind: e.kind, msg: e.message, line: e.line, file: e.file };
      I.snapError(e);
    } else throw e;
  }
  res.output = I.out;
  res.trace = I.trace;
  res.stats = I.stats;
  res.steps = I.steps;
  if (crashed && crashed.kind !== 'exception') {
    // crashed outside the student's own code? then the structure they left behind is broken — say so
    const f = Q.files.find(x => x.name === crashed.file);
    let where = null;
    if (crashed.file === 'support.h') where = 'the test helper that prints/frees the result';
    else if (crashed.file === 'tester.cpp') where = 'the test main()';
    else if (f && f.locked) where = 'the given file ' + f.name;
    else if (f) { const L = String(code[f.name] !== undefined ? code[f.name] : f.starter).split('\n'); const mi = L.findIndex(l => l.includes('======================= TODO')); if (mi >= 0 && crashed.line && crashed.line < mi + 1) where = 'the given code above the TODO line'; }
    if (where && crashed.kind !== 'compile' && !(Q.lab === 3 && crashed.kind === 'timeout')) {
      let why = Q.lab === 3 ? ' — the given code is correct: it ran into what your function left behind (a slot with the wrong state, a wrong count / size, an id that does not match its name, or a vector with the wrong size). Open the visualizer and look at the last steps of your function.'
        : ' — the given code is correct: it crashed because of the structure your function left behind (a cycle, a node that was deleted but is still linked, or a next that was never set). Open the visualizer and look at the last steps of your function.';
      if (/uninitiali[sz]ed pointer/.test(crashed.msg) && Q.support === 'node') why = " — a node's next was never set. Node<T> has no constructor: after new Node<T> you must set data AND next yourself.";
      else if (/uninitiali[sz]ed value/.test(crashed.msg)) why = ' — your function returned (or left) a value that was never initialized: a variable without a starting value (e.g. int n; instead of int n = 0;) or a path that returns before setting it.';
      else if (/destroyed local object/.test(crashed.msg)) why = ' — your function returned or linked the address of a LOCAL variable. Locals are destroyed when the function returns; use a node made with new, or return dummy.next instead of &dummy.';
      else if (/too much output/.test(crashed.msg)) why = ' — printing never ends because the structure your function left behind has a CYCLE (some next points back to an earlier node). Open the visualizer: the ↻ marker shows the step where the cycle appears.';
      crashed.msg = crashed.msg + '  [in ' + where + ']' + why;
    }
  }
  if (crashed && /^Step limit exceeded/.test(crashed.msg) && Q.lab === 3) crashed.msg = crashed.msg.replace(/ — most likely.*$/, ' — ' + projLoopHint(I.loopFns, Q));
  if (crashed && /^Stack overflow/.test(crashed.msg) && Q.lab === 3) crashed.msg = crashed.msg.replace(/ — the base case.*$/, '') + ' — in a graph search this means dfs(u) is called again on a vertex it already visited: set seen[u] = true at the START of dfs(u), before the loop over its neighbours, and recurse only into neighbours that are not seen.';
  if (crashed && /^Step limit exceeded/.test(crashed.msg) && Q.lab === 2) crashed.msg = crashed.msg.replace(/ — most likely.*$/, ' — most likely an infinite loop: the walk never moves down (a missing p = p->left / p = p->right), or in a heap the index never changes (i = (i - 1) / 2 going up, i = 2 * i + 1 going down)');
  if (crashed && /^Step limit exceeded/.test(crashed.msg) && Q.support === 'adt') crashed.msg = crashed.msg.replace(/ — most likely.*$/, ' — most likely an infinite loop: the loop condition never becomes false (e.g. re-enqueuing everything with no sentinel or count, or a recursion/loop that never empties the structure).');
  if (crashed) { res.status = crashed.kind === 'timeout' ? 'timeout' : 'crash'; res.crash = crashed; return res; }
  I.finalSnap('program finished: all objects in main() destroyed');
  const leaks = I.recs.filter(r => r.onHeap && !r.deleted && r.kind !== 'exc');
  if (leaks.length) { res.leak = memcheckReport(I, leaks, PIDSEQ++); res.leakIds = leaks.map(r => r.id); }
  // runtime constraint checks
  const C = Q.checks || {}, st = I.stats;
  if (C.noNew && st.news > 0) { const na = st.newArrs || 0; res.issues.push(na === st.news ? `This question allows no extra memory: 'new' allocated an array/value ${na} time(s). Relink the existing nodes instead.` : `No new nodes may be allocated in this question ('new' was executed ${st.news} time(s)). Relink the existing nodes.`); }
  if (C.relink && st.dataWrites > 0) res.issues.push(`Node data was overwritten ${st.dataWrites} time(s). This question requires changing links (next/prev), not data.`);
  if (C.maxStacks !== undefined && st.adt.Stack > C.maxStacks) res.issues.push(`At most ${C.maxStacks} extra Stack(s) allowed; your code created ${st.adt.Stack} (copies and pass-by-value count too).`);
  if (C.maxQueues !== undefined && st.adt.Queue > C.maxQueues) res.issues.push(`At most ${C.maxQueues} extra Queue(s) allowed; your code created ${st.adt.Queue}.`);
  return res;
}
function normOut(s) { return s.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, ''); }
// the student's own main(): same checks as a test, no expected output
function runCustom(Q, code, src) {
  const r = runTest(Q, code, { name: 'my test', code: '' }, { rawTester: src });
  if (r.status === 'compile') return { compile: r.compile };
  if (r.crash && r.crash.kind === 'compile') return { compile: { file: r.crash.file, line: r.crash.line, msg: r.crash.msg } };
  return r;
}
function evaluate(Q, code) {
  // compile once (also gives static checks)
  const I = new Interp({});
  I.userFiles = new Set(Q.files.filter(f => !f.locked).map(f => f.name));
  I.adtExc = Q.support === 'adt';
  try { I.load(loadFiles(Q, code).concat([{ src: SUPPORT[Q.support || 'none'], file: 'support.h' }])); }
  catch (e) { if (e instanceof CppError) return { compile: { file: e.file, line: e.line, msg: e.message }, results: [] }; throw e; }
  const stat = staticIssues(I, Q, code);
  const results = Q.tests.map(T => {
    const r = runTest(Q, code, T);
    if (r.status === 'compile') return r;
    r.expected = T.expected;
    if (r.status === 'pass') {
      r.outOk = normOut(r.output) === normOut(T.expected || '');
      r.issues = stat.concat(r.issues);
      if (!r.outOk || r.leak || r.issues.length) r.status = 'fail';
    }
    return r;
  });
  const ce = results.find(r => r.crash && r.crash.kind === 'compile');
  if (ce) return { compile: { file: ce.crash.file, line: ce.crash.line, msg: ce.crash.msg }, results: [] };
  const passed = results.filter(r => r.status === 'pass').length;
  if (Q.parts) {   // graded in parts: each part has its own weight, split evenly over its tests
    let g = 0;
    const parts = Q.parts.map(p => { const ok = p.tests.filter(i => results[i] && results[i].status === 'pass').length; const pts = p.w * ok / Math.max(1, p.tests.length); g += pts; return { t: p.t, w: p.w, ok, n: p.tests.length, pts: Math.round(pts * 10) / 10 }; });
    return { results, passed, grade: Math.round(g), parts, staticIssues: stat };
  }
  return { results, passed, grade: Math.round(100 * passed / Math.max(1, results.length)), staticIssues: stat };
}

Interp.prototype.beginUser = function () {
  if (!this.record) { this.record = true; this.stats.news = 0; this.stats.newArrs = 0; this.stats.deletes = 0; this.stats.dataWrites = 0; this.stats.adt = { Stack: 0, Queue: 0 }; this.stats.calls = {}; this.stats.recursed = {}; }
};
Interp.prototype.finalSnap = function (note) {
  if (!this.record) return;
  const s = this.serialize();
  s.line = null; s.note = note; s.after = true;
  if (this.pendingNote) { s.ev = this.pendingNote; this.pendingNote = null; }
  this.trace.push(s);
};

