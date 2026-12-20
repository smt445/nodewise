// ============================================================
//  C++ subset interpreter with heap model + step recorder
// ============================================================
const UNINIT = undefined;
class Ptr { constructor(rec, off = 0) { this.rec = rec; this.off = off; } }
class LvPtr { constructor(lv, desc) { this.lv = lv; this.desc = desc; } }
class Str { constructor(s) { this.s = s; } }
class StlIt { constructor(rec, i, rev) { this.rec = rec; this.i = i; this.rev = !!rev; } }   // std::list / std::vector / std::map … iterator
class BraceVal { constructor(items) { this.items = items; } }   // a {a, b, …} initializer list before it knows its type
class Closure { constructor(fn, scopes, thisRec) { this.fn = fn; this.scopes = scopes; this.thisRec = thisRec; } }   // a lambda
const OSTREAM = { ostream: true };
class SStream { constructor(init) { this.buf = init || ''; this.pos = 0; this.bad = false; } }   // std::ostringstream / stringstream / istringstream: << appends, >> and getline read from pos
const ENDL = { endl: true };
const CLIMITS = { INT_MAX: 2147483647, INT_MIN: -2147483648, UINT_MAX: 4294967295, LONG_MAX: 9223372036854775807n, LONG_MIN: -9223372036854775808n, LLONG_MAX: 9223372036854775807n, LLONG_MIN: -9223372036854775808n, ULONG_MAX: 18446744073709551615n, ULLONG_MAX: 18446744073709551615n, SHRT_MAX: 32767, SHRT_MIN: -32768, CHAR_MAX: 127, CHAR_MIN: -128, EXIT_SUCCESS: 0, EXIT_FAILURE: 1 };
const BOOLALPHA = { manip: 'boolalpha' };
const NOBOOLALPHA = { manip: 'noboolalpha' };
const FIXED = { manip: 'fixed' };
class Rec {
  constructor(id, kind, cls) {
    this.id = id; this.kind = kind; this.cls = cls;
    this.fields = {}; this.cells = null; this.items = null;
    this.deleted = false; this.dead = false; this.onHeap = false; this.label = null;
  }
}
class ReturnSig { constructor(v, lv) { this.v = v; this.lv = lv; } }
class BreakSig {}
class ContinueSig {}
class ThrowSig { constructor(v, line) { this.v = v; this.line = line; } }

class Interp {
  constructor(opts = {}) {
    this.classes = new Map(); this.funcs = new Map(); this.globals = new Map(); this.typedefs = new Map();
    this.recs = []; this.nextId = 1;
    this.trace = []; this.record = false; this.mute = 0;
    this.steps = 0; this.stepLimit = opts.stepLimit || 4000; this.maxTrace = opts.maxTrace || 3000;
    this.out = ''; this.callStack = []; this.harnessRoots = []; this.typeNames = new Set(); this.callSeq = 0;
    this.stats = { news: 0, deletes: 0, dataWrites: 0, adt: { Stack: 0, Queue: 0 }, calls: {}, recursed: {}, loops: 0 };
    this.sources = [];
    this.adtNames = { Stack: 'Stack', Queue: 'Queue' };
    this.pendingNote = null;
    this.userFiles = new Set(['user']); this.testFile = 'tester.cpp';
  }

  // ---------------- loading ----------------
  load(files) { // [{src, file}]
    if (files.some(f => STL_PRELUDE_RE.test(f.src)) && !files.some(f => f.file === '<stl>')) files = [{ src: STL_PRELUDE, file: '<stl>' }].concat(files);
    const lexed = files.map(f => ({ f, toks: lex(f.src, f.file) }));
    for (const x of lexed) scanTypeNames(x.toks, this.typeNames);
    for (const x of lexed) {
      const P = new Parser(x.toks, this.typeNames, x.f.file);
      const prog = P.parseProgram();
      (this.progs = this.progs || []).push({ prog, file: x.f.file });
      this.register(prog, x.f.file);
    }
    for (const [, c] of this.classes) this.finalizeClass(c);
    if (typeof typeCheck === 'function' && !this.noTypeCheck) typeCheck(this);
    // exception names: only declared classes exist (plus Stack/QueueException when the given Stack/Queue ADT is used)
    const builtinExc = n => this.adtExc && (n === 'StackException' || n === 'QueueException');
    const known = [...this.classes.keys()].filter(n => /Exception$/.test(n)).concat(this.adtExc ? ['StackException', 'QueueException'] : []);
    const dist = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } } return d[b.length]; };
    for (const x of lexed) {
      if (!this.userFiles.has(x.f.file)) continue;
      for (const t of x.toks) {
        if (t.t !== 'id' || !/Exception$/.test(t.v) || this.classes.has(t.v) || builtinExc(t.v)) continue;
        const best = known.map(n => [n, dist(n.toLowerCase(), t.v.toLowerCase())]).sort((a, b) => a[1] - b[1])[0];
        throw new CppError(`'${t.v}' was not declared in this scope` + (best && best[1] <= 4 ? ` — did you mean '${best[0]}'? (check the spelling letter by letter)` : '') + (known.length ? ` — the exception classes available here: ${known.join(', ')}` : ' — no exception class with this name exists in this question'), t.line, 'compile', x.f.file);
      }
    }
    // StackException / QueueException have ONLY the constructor (const string& err)
    for (const x of lexed) {
      if (!this.userFiles.has(x.f.file)) continue;
      const T = x.toks;
      for (let i = 0; i + 2 < T.length; i++) {
        const t = T[i], b = T[i - 1];
        if (t.t !== 'id' || (t.v !== 'StackException' && t.v !== 'QueueException') || this.classes.has(t.v)) continue;
        if (T[i + 1].t === 'op' && T[i + 1].v === '(' && T[i + 2].t === 'op' && T[i + 2].v === ')' && !(b && b.t === 'op' && (b.v === '~' || b.v === '::')))
          throw new CppError(`no matching constructor for '${t.v}()' — ${t.v} here has only ${t.v}(const string& err), so give it a message: throw ${t.v}("${t.v === 'StackException' ? 'stack' : 'queue'} empty");`, t.line, 'compile', x.f.file);
      }
    }
  }
  register(prog, file) {
    for (const td of prog.typedefs) this.typedefs.set(td.name, td.type);
    for (const c of prog.classes) {
      if (this.classes.has(c.name)) throw new CppError(`redefinition of class '${c.name}'`, c.line, 'compile', file);
      const cls = { name: c.name, fields: c.fields, methods: new Map(), file, line: c.line, tparams: c.tparams || null, tdefaults: c.tdefaults || [], hasBase: !!c.hasBase, base: c.base || null, rawMethods: c.methods };
      for (const m of c.methods) this.addMethod(cls, m);
      this.classes.set(c.name, cls);
    }
    for (const f of prog.funcs) {
      if (f.cls) {
        const cls = this.classes.get(f.cls);
        if (!cls) throw new CppError(`'${f.cls}' has not been declared`, f.line, 'compile', file);
        this.addMethod(cls, f, true);
      } else {
        if (f.proto) { if (!this.funcs.has(f.name)) this.funcs.set(f.name, []); continue; }
        const list = this.funcs.get(f.name) || [];
        const fsig = g => g.params.map(p => (p.type ? p.type.base + '*'.repeat(p.type.ptr || 0) : '?')).join(',');
        const same = list.findIndex(g => g.params.length === f.params.length && fsig(g) === fsig(f));   // same name, other parameter types = an overload
        if (same >= 0) {
          if (list[same].file === f.file) throw new CppError(`redefinition of '${f.name}'`, f.line, 'compile', file);
          list[same] = f;
        } else list.push(f);
        this.funcs.set(f.name, list);
      }
    }
    for (const g of prog.globals) this.execGlobalDecl(g);
  }
  addMethod(cls, f, outOfClass) {
    const list = cls.methods.get(f.name) || [];
    const sig = (fn) => fn.params.map(p => (p.type.cnst && (p.type.ptr || p.type.ref) ? 'const ' : '') + p.type.base + '*'.repeat(p.type.ptr || 0) + (p.type.ref ? '&' : '')).join(',');
    const sameIdx = list.findIndex(g => g.params.length === f.params.length && (g.isConst || false) === (f.isConst || false) && sig(g) === sig(f));
    if (sameIdx >= 0) {
      const g = list[sameIdx];
      // keep default arguments declared on the prototype
      f.params.forEach((p, i) => { if (!p.def && g.params[i] && g.params[i].def) p.def = g.params[i].def; });
      if (g.isStatic) f.isStatic = true;
      if (g.proto || !f.body) { if (f.body) list[sameIdx] = f; }
      else if (f.body) {
        if (g.file === f.file) throw new CppError(`redefinition of '${cls.name}::${f.name}'`, f.line, 'compile', f.file);
        list[sameIdx] = f; // user definition overrides header
      }
    } else {
      if (outOfClass && !list.length && !f.isCtor && !f.isDtor && !f.name.startsWith('operator'))
        throw new CppError(`no member function '${f.name}' declared in class '${cls.name}'`, f.line, 'compile', f.file);
      if (outOfClass && list.length && !f.isCtor && !f.isDtor && f.body && list.every(g => g.params.length !== f.params.length || !g.proto || (g.isConst || false) !== (f.isConst || false) || sig(g) !== sig(f))) {
        const near = list.find(g => g.params.length === f.params.length);
        const ps = fn => '(' + fn.params.map(p => (p.type.cnst && (p.type.ptr || p.type.ref) ? 'const ' : '') + p.type.base + '*'.repeat(p.type.ptr || 0) + (p.type.ref ? '&' : '')).join(', ') + ')' + (fn.isConst ? ' const' : '');
        if (near) throw new CppError(`no declaration matches '${cls.name}::${f.name}${ps(f)}' — the class declares '${f.name}${ps(near)}'` + ((near.isConst || false) !== (f.isConst || false) ? ` (the 'const' after the parameter list must match)` : ''), f.line, 'compile', f.file);
      }
      list.push(f);
    }
    cls.methods.set(f.name, list);
  }
  finalizeClass(c) {
    c.isNode = c.fields.some(f => f.type.ptr > 0 && f.type.base === c.name);
  }
  execGlobalDecl(g) {
    for (const d of g.decls) {
      const t = d.type;
      let v = d.init ? this.coerce(t, this.eval(d.init), d.name) : this.defaultValue(t, true);
      this.globals.set(d.name, { name: d.name, type: t, value: v });
    }
  }

  // ---------------- errors / helpers ----------------
  err(msg, line, kind) {
    if (this.record && !this.errSnap && this.callStack.length) { try { this.errSnap = this.serialize(); this.errSnap.file = this.curFile(); } catch (z) { } }
    throw new CppError(msg, line, kind || 'runtime', this.curFile());
  }
  noteThrow() { if (this.record) { try { this.throwSnap = this.serialize(); this.throwSnap.file = this.curFile(); } catch (z) { } } }
  curFrame() { return this.callStack[this.callStack.length - 1]; }
  curFile() { const f = this.curFrame(); return f ? f.file : 'user'; }
  resolveType(t) {
    if (!t) return t;
    let r = t;
    let guard = 0;
    const fr0 = this.callStack && this.callStack.length ? this.callStack[this.callStack.length - 1] : null;
    const tb = fr0 && fr0.thisRec && fr0.thisRec.tbind;
    if (tb && tb.has(r.base)) { const b = tb.get(r.base); r = Object.assign({}, b, { ptr: (b.ptr || 0) + (r.ptr || 0), ref: r.ref, cnst: r.cnst || b.cnst }); }
    while (this.typedefs.has(r.base) && guard++ < 10) {
      const td = this.typedefs.get(r.base);
      r = Object.assign({}, td, { ptr: (td.ptr || 0) + (r.ptr || 0), ref: r.ref || td.ref, cnst: r.cnst });
    }
    return r;
  }
  isClassType(t) { t = this.resolveType(t); return !t.ptr && (this.classes.has(t.base) || ADT_TYPES.has(t.base) || STL_TYPES.has(t.base) || STL_FUNCTORS.has(t.base) || /Exception$/.test(t.base)); }
  // which template parameters of class c are bound to class-like types (functors, KeyValuePair, ...)
  bindTemplate(c, t) {
    if (!c.tparams || !c.tparams.length) return null;
    const m = new Map();
    c.tparams.forEach((n, i) => {
      let a = t.args && t.args[i] ? t.args[i] : c.tdefaults[i];
      if (!a || a.num !== undefined) return;
      a = this.resolveType(a);
      if (!a.ptr && (this.classes.has(a.base) || STL_FUNCTORS.has(a.base) || STL_TYPES.has(a.base) || a.base === 'string')) m.set(n, a);
    });
    return m.size ? m : null;
  }
  newRec(kind, cls) { const r = new Rec(this.nextId++, kind, cls); this.recs.push(r); return r; }
  defaultValue(t, valueInit) {
    t = this.resolveType(t);
    if (t.ptr > 0) return valueInit ? null : UNINIT;
    if (!valueInit) return UNINIT;
    switch (t.base) { case 'bool': return false; case 'char': return '\0'; case 'string': return new Str(''); default: return 0; }
  }
  descVal(v) {
    if (v === UNINIT) return 'an uninitialized value';
    if (v === null) return 'NULL';
    if (v instanceof Ptr) return v.rec.kind === 'arr' ? 'an array pointer' : `a pointer to node #${v.rec.id}`;
    if (v instanceof Rec) return `a ${v.cls || v.kind} object`;
    if (v instanceof Str) return `"${v.s}"`;
    if (typeof v === 'string') return `'${v}'`;
    return String(v);
  }
  toNum(v, line, what, big) {
    if (typeof v === 'number') return v;
    if (typeof v === 'bigint') return big ? v : Number(v);
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'string') return v.charCodeAt(0) || 0;
    if (v === UNINIT) {
      // a MEMBER read through implicit this? then say so — and point at a constructor parameter that hides it
      const fr = this.curFrame();
      if (what && /^\w+$/.test(what) && fr && fr.thisRec && fr.thisRec.fields && Object.prototype.hasOwnProperty.call(fr.thisRec.fields, what) && !fr.scopes.some(sc => sc.has(what))) {
        const c = this.classes.get(fr.thisRec.cls);
        const ctors = c && c.methods.get(fr.thisRec.cls) || [];
        const shadow = [].concat(ctors).some(f => f && (f.params || []).some(p => p.name === what));
        this.err(`use of uninitialized member '${what}' (this->${what}) — no constructor ever assigned it.` + (shadow ? ` Your constructor has a PARAMETER also called '${what}': inside the constructor, '${what}' means the parameter, so the member stays garbage. Write 'this->${what} = ${what};' (or ': ${what}(${what})' in the initializer list).` : ` Assign it in every constructor.`), line);
      }
      this.err(`use of uninitialized value${what ? ': ' + what : ''} (read before it was ever assigned)`, line);
    }
    if (v === null || v instanceof Ptr) this.err(`a pointer cannot be used as a number${what ? ': ' + what : ''}`, line);
    if (v instanceof Rec) this.err(`an object cannot be used as a number${what ? ': ' + what : ''}`, line);
    this.err(`cannot convert ${this.descVal(v)} to a number`, line);
  }
  streamRead(ss, lv, line) {   // ss >> x : skip blanks, then read one item of x's type
    const B = ss.buf; let p = ss.pos;
    while (p < B.length && /\s/.test(B[p])) p++;
    const t = lv.type || { base: 'auto' }, base = t.base;
    let m = null;
    if (!ss.bad && p < B.length) {
      if (base === 'char') m = B[p];
      else if (base === 'string' || base === 'auto') m = (/^\S+/.exec(B.slice(p)) || [null])[0];
      else if (base === 'double' || base === 'float') m = (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(B.slice(p)) || [null])[0];
      else m = (/^[+-]?\d+/.exec(B.slice(p)) || [null])[0];
    }
    if (m === null) { ss.bad = true; ss.pos = p; if (base !== 'char' && base !== 'string' && base !== 'auto') lv.set(0, line); return; }
    ss.pos = p + m.length;
    if (base === 'char') lv.set(m, line);
    else if (base === 'string' || base === 'auto') lv.set(new Str(m), line);
    else lv.set(this.coerce(t, Number(m), 'stream input', line), line);
  }
  toBool(v, line, what) {
    if (v instanceof SStream) return !v.bad;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (typeof v === 'bigint') return v !== 0n;
    if (typeof v === 'string') return v !== '\0';
    if (v === null) return false;
    if (v instanceof Ptr || v instanceof LvPtr) return true;
    if (v === UNINIT) this.err(`condition uses an uninitialized value: ${what || ''} — it was never assigned`, line);
    if (v instanceof Str) return true;
    this.err(`${this.descVal(v)} cannot be used as a condition`, line);
  }
  coerce(t, v, name, line) {
    if (v === UNINIT) return UNINIT;
    t = this.resolveType(t);
    if (v instanceof BraceVal) return this.fromBrace(t, v, name, line);
    if (v instanceof Closure) return v;
    if (t.base === 'stlit' || v instanceof StlIt) { if (t.base === 'stlit' && v instanceof StlIt) return v; if (t.base === 'auto') return v; this.err(`cannot assign ${v instanceof StlIt ? 'an iterator' : this.descVal(v)} to '${name}' (${typeStr(t)})`, line); }
    if (t.ptr > 0) {
      if (v === null) return null;
      if (v instanceof Ptr || v instanceof LvPtr) return v;
      if (v instanceof Rec && v.kind === 'arr') return new Ptr(v, 0);
      if (v instanceof Str) return new Ptr(this.makeCStr(v.s, true), 0);
      if (v === 0) return null;
      if (v instanceof Rec) this.err(`'${name}' is a pointer (${typeStr(t)}) but a ${v.cls} object is assigned to it — missing '&' or 'new'?`, line);
      this.err(`cannot assign ${this.descVal(v)} to pointer '${name}' (${typeStr(t)})`, line);
    }
    if (this.isClassType(t)) {
      if (v instanceof Ptr || v === null) { const tr = this.lookup(name, line, true); const rr = tr && tr.get && tr.get(); if (rr instanceof Rec && rr.starTrap) this.err(`cannot assign a pointer to '${name}' — ` + rr.starTrap, line, 'compile'); this.err(`'${name}' is a ${t.base} object, not a pointer — did you mean '${t.base}* ${name}'? (cannot assign a pointer to an object)`, line); }
      if (v instanceof Rec) return v;
      this.err(`cannot assign ${this.descVal(v)} to '${name}' (${typeStr(t)})`, line);
    }
    if (v instanceof Ptr || v instanceof LvPtr || v === null) {
      if (t.base === 'bool') return v !== null;
      if (t.base === 'string' && !t.ptr && v instanceof Ptr && v.rec.kind === 'arr' && v.rec.cells.some(c => typeof c === 'string')) {
        let str = ''; for (let i = v.off; i < v.rec.cells.length && v.rec.cells[i] !== '\0'; i++) str += this.str(v.rec.cells[i]); return new Str(str);
      }
      this.err(`'${name}' is a ${t.base}; cannot assign a pointer to it — did you mean to read a field (e.g. ->data)?`, line);
    }
    if (v instanceof Rec) {
      if (['int', 'char', 'bool', 'double', 'string'].includes(t.base)) this.err(`cannot assign a ${v.cls || 'object'} to '${name}' (${t.base})`, line);
      return v;
    }
    switch (t.base) {
      case 'int': { const n0 = this.toNum(v, line, name, true); const n = typeof n0 === 'bigint' ? n0 : Math.trunc(n0); return t.ptr ? n : wrapInt(n, t.ik); }
      case 'char': return typeof v === 'string' ? v : String.fromCharCode(this.toNum(v, line, name));
      case 'bool': return this.toBool(v, line, name);
      case 'double': return this.toNum(v, line, name);
      case 'string': if (v instanceof Str) return v; if (typeof v === 'string') return new Str(v); this.err(`cannot assign ${this.descVal(v)} to a string`, line);
      case 'void': return v;
      default: return v; // template parameter (T)
    }
  }
  fromBrace(t, bv, name, line) {
    if (t.base === 'auto') this.err(`cannot deduce the type of '${name}' from a {…} list — write the type`, line, 'compile');
    if (t.ptr || (!this.isClassType(t))) { if (bv.items.length > 1) this.err(`too many values in {…} for '${name}' (${typeStr(t)})`, line, 'compile'); return bv.items.length ? this.coerce(t, bv.items[0], name, line) : this.defaultValue(t, true); }
    const r = this.construct(t, [], { line, brace: bv.items.map(v => ({ v })) }); r.temp = true; return r;
  }
  makeCStr(s, isStatic) {
    const r = this.newRec('arr', 'char'); r.cells = [...s, '\0']; r.label = isStatic ? '"' + s + '"' : null; r.cstr = true;
    return r;
  }

  // ---------------- step recording ----------------
  tick(line) {
    if (++this.steps > this.stepLimit) this.loopFns = this.callStack.filter(f => f.fn && this.userFiles.has(f.file)).map(f => f.fn.name).reverse();
    if (this.steps > this.stepLimit) this.err(`Step limit exceeded (${this.stepLimit} steps) — most likely an infinite loop: the loop variable may never advance (e.g. a missing curr = curr->next), or the list has a cycle`, line, 'timeout');
  }
  canRecord() {
    const f = this.curFrame();
    if (!(this.record && f && this.userFiles.has(f.file))) return false;
    if (this.targets && this.targets.size) return this.callStack.some(x => this.userFiles.has(x.file) && this.targets.has(x.fn.name));
    return true;
  }
  inUser() {
    if (this.targets && this.targets.size) return this.callStack.some(f => this.userFiles.has(f.file) && this.targets.has(f.fn.name));
    const f = this.curFrame(); return !!(f && this.userFiles.has(f.file));
  }
  siteStack() { return this.callStack.slice().reverse().map(f => ({ fn: f.fn.cls ? f.fn.cls + '::' + f.fn.name : f.fn.name, file: f.file, line: f.cur || f.fn.line })); }
  snap(line, note, extra) {
    if (!this.canRecord()) return;
    if (this.trace.length >= this.maxTrace) return;
    const s = this.serialize();
    s.line = line; s.note = note || null; s.file = this.curFile();
    if (this.pendingNote) { s.ev = this.pendingNote; this.pendingNote = null; }
    if (extra) Object.assign(s, extra);
    this.trace.push(s);
  }
  snapError(e) {
    if (!this.record) return;
    const s = (e.kind === 'exception' ? this.throwSnap : this.errSnap) || this.serialize();
    s.line = e.line; s.err = e.message; s.errKind = e.kind; s.file = e.file || this.curFile();
    this.trace.push(s);
  }
  addEv(txt) { if (!this.canRecord()) return; this.pendingNote = this.pendingNote ? this.pendingNote + ' · ' + txt : txt; }
  sv(v) {
    if (v === UNINIT) return { u: 1 };
    if (v === null) return { n: 1 };
    if (v instanceof Ptr) return { p: v.rec.id, o: v.off };
    if (v instanceof LvPtr) return { lp: v.desc };
    if (v instanceof Rec) return { r: v.id };
    if (v instanceof Str) return { s: v.s };
    if (v instanceof StlIt) return { s: v.i >= v.rec.items.length ? 'end()' : v.i < 0 ? 'rend()' : 'it → [' + v.i + ']' };
    if (v instanceof Closure) return { s: 'lambda' };
    if (v instanceof BraceVal) return { s: '{…}' };
    if (v === OSTREAM) return { s: '<cout>' };
    if (v instanceof SStream) return { s: '<stringstream "' + v.buf.slice(v.pos, v.pos + 30) + '">' };
    if (typeof v === 'string') return { c: v };
    return { v };
  }
  reach(extraRoots) {
    const seen = new Set();
    const stack = [];
    const push = (v) => {
      if (v instanceof Ptr) { if (!seen.has(v.rec)) { seen.add(v.rec); stack.push(v.rec); } }
      else if (v instanceof Rec) { if (!seen.has(v)) { seen.add(v); stack.push(v); } }
    };
    for (const fr of this.callStack) {
      if (fr.thisRec) push(fr.thisRec);
      for (const sc of fr.scopes) for (const [, sl] of sc) { if (sl.ref) { try { push(sl.ref.get()); } catch (e) {} } else push(sl.value); }
    }
    for (const r of this.harnessRoots) { if (r && typeof r.get === 'function') { try { push(r.get()); } catch (e) {} } else push(r); }
    if (extraRoots) for (const r of extraRoots) push(r);
    if (this.retRoot !== undefined) push(this.retRoot);
    for (const [, g] of this.globals) push(g.value);
    while (stack.length) {
      const r = stack.pop();
      if (r.deleted || r.dead) continue;
      for (const k in r.fields) push(r.fields[k]);
      if (r.cells) for (const c of r.cells) push(c);
      if (r.items) for (const c of r.items) push(c);
    }
    return seen;
  }
  serialize() {
    const reach = this.reach();
    const recs = [];
    for (const r of this.recs) {
      if (r.dead || r.kind === 'exc' || r.hidden) continue;
      if (r.kind === 'arr' && r.label && r.label[0] === '"') continue;
      const o = { id: r.id, k: r.kind, c: r.cls, h: r.onHeap, d: r.deleted, l: r.label };
      if (r.kind === 'obj') { o.f = {}; for (const k in r.fields) o.f[k] = this.sv(r.fields[k]); }
      if (r.cells) o.cells = r.cells.map(x => this.sv(x));
      if (r.items) o.items = r.items.map(x => this.sv(x));
      if (r.onHeap && !r.deleted && !reach.has(r)) o.lost = true;
      if (r.owner) o.own = r.owner.id;
      recs.push(o);
    }
    const frames = this.callStack.filter(f => this.userFiles.has(f.file) || f.file === this.testFile).map(fr => {
      const vars = [];
      for (const sc of fr.scopes) for (const [, sl] of sc) {
        let v;
        if (sl.ref) { try { v = sl.ref.get(); } catch (e) { v = UNINIT; } }
        else v = sl.value;
        vars.push({ n: sl.name, t: typeStr(sl.type), v: this.sv(v), ref: !!sl.ref, ptr: (this.resolveType(sl.type).ptr || 0) > 0 || sl.arr });
      }
      return { fn: fr.file === this.testFile ? 'main (tester.cpp)' : (fr.fn.cls ? fr.fn.cls + '::' + fr.fn.name : fr.fn.name), test: fr.file === this.testFile, self: fr.thisRec ? fr.thisRec.id : null, vars, line: fr.cur || fr.line, file: fr.file, cid: fr.cid };
    });
    return { recs, frames, out: this.out, step: this.steps };
  }
  classMeta() {
    const m = {};
    for (const [n, c] of this.classes) m[n] = { node: c.isNode, fields: c.fields.map(f => ({ n: f.name, ptr: (this.resolveType(f.type).ptr || 0), base: this.resolveType(f.type).base, arr: !!f.arr, cls: this.isClassType(f.type) })) };
    return m;
  }

  // ---------------- object model ----------------
  // argument values for choosing between overloads with the same number of parameters (only when there is a choice)
  overloadVals(c, name, args) {
    const list = (c.methods.get(name) || []).filter(f => f.body && f.params.length >= args.length && f.params.filter(p => !p.def).length <= args.length);
    return list.length > 1 ? args.map(a => this.eval(a)) : undefined;
  }
  findMethod(cls, name, nargs, line, quiet, argVals) {
    const c = this.classes.get(cls);
    if (!c) { if (quiet) return null; this.err(`unknown class '${cls}'`, line); }
    const list = c.methods.get(name);
    if (!list || !list.length) { if (quiet) return null; this.err(`class '${cls}' has no member function named '${name}'`, line); }
    const ok = list.filter(f => f.params.length >= nargs && f.params.filter(p => !p.def).length <= nargs);
    if (!ok.length) { if (quiet) return null; this.err(`no matching function for call to '${cls}::${name}' with ${nargs} argument(s)`, line); }
    let withBody = ok.filter(f => f.body);
    if (!withBody.length) { if (quiet) return null; this.err(`'${cls}::${name}' is declared but never defined`, line); }
    if (argVals && withBody.length > 1) withBody = this.rankOverloads(withBody, argVals);
    const curFn = this.curFrame() && this.curFrame().fn;
    // prefer const/non-const match
    return withBody[0];
  }
  rankOverloads(withBody, argVals) {
    {
      const score = (f) => { let sc = 0; argVals.forEach((v, i) => { const p = f.params[i]; if (!p) return; const t = this.resolveType(p.type);
        const isObj = v instanceof Rec && v.kind !== 'arr';
        if (t.base === 'string' && !t.ptr) { sc += v instanceof Str ? 4 : -5; return; }
        if (STL_TYPES.has(t.base) && !t.ptr) { sc += (v instanceof Rec && v.stl && v.adt === t.base) ? 3 : -5; return; }
        if (!t.ptr && !this.isClassType(t) && !BUILTIN_TYPES.has(t.base) && !STL_TYPES.has(t.base)) return;   // a template parameter: matches anything, weakest
        if (isObj && !t.ptr && t.base === v.cls) sc += 2; else if (isObj && !t.ptr && this.isClassType(t)) sc += 1;
        else if (!isObj && !this.isClassType(t)) {
          const isP = v instanceof Ptr || v instanceof LvPtr || v === null;
          if (t.ptr > 0) sc += isP ? 2 : v === 0 ? 0 : -5;
          else sc += isP ? (t.base === 'bool' ? 0 : -5) : 1;
        } else sc -= 5; }); return sc; };
      return withBody.slice().sort((a, b) => score(b) - score(a));
    }
  }
  construct(t, args, opts = {}) { // args: array of {v} or {lv}
    t = this.resolveType(t);
    const base = t.base;
    if (STL_FUNCTORS.has(base) && !this.classes.has(base)) { const r = this.newRec('obj', base); r.builtinFunctor = base; r.label = opts.label || null; return r; }
    if (STL_TYPES.has(base) && !this.classes.has(base)) {
      const r = this.newRec('adt', base); r.items = []; r.adt = base; r.stl = true; r.elemT = t.args && t.args[0] ? t.args[0] : { base: 'int', ptr: 0 }; r.onHeap = !!opts.onHeap; r.label = opts.label || null;
      if (ASSOC_TYPES.has(base)) {
        r.assoc = true; r.isMap = /map$/.test(base); r.sorted = !/^unordered/.test(base); r.keyT = r.elemT;
        if (r.isMap) { r.valT = t.args && t.args[1] ? t.args[1] : { base: 'int', ptr: 0 }; r.elemT = { base: 'pair', args: [r.keyT, r.valT], ptr: 0 }; }
        const cmpT = r.sorted && t.args && t.args[r.isMap ? 2 : 1]; r.greater = !!(cmpT && cmpT.base === 'greater');
        if (args.length === 1) { const src = this.argVal(args[0]); if (!(src instanceof Rec && src.kind === 'adt')) this.err(`no std::${base} constructor takes that argument`, opts.line, 'compile'); for (const x of src.items) this.assocInsert(r, this.assocItem(r, x, opts.line), opts.line); }
        else if (args.length > 1) this.err(`no std::${base} constructor takes ${args.length} arguments here`, opts.line, 'compile');
        if (opts.brace) for (const a of opts.brace) this.assocInsert(r, this.assocItem(r, this.argVal(a), opts.line), opts.line);
        return r;
      }
      if (opts.brace && !args.length) { for (const a of opts.brace) { const v = this.argVal(a); r.items.push(v instanceof Rec && !(v instanceof BraceVal) ? Object.assign(this.copyObj(v), { owner: r }) : this.coerce(r.elemT, v, 'element', opts.line)); } return r; }
      if (args.length === 1) {
        const src = this.argVal(args[0]);
        if (src instanceof Rec && src.kind === 'adt') r.items = src.items.map(x => x instanceof Rec ? Object.assign(this.copyObj(x), { owner: r }) : x);
        else { const n = this.toNum(src, opts.line); for (let k = 0; k < n; k++) r.items.push(this.stlDefault(r.elemT, r)); }
      } else if (args.length === 2) { const n = this.toNum(this.argVal(args[0]), opts.line), v = this.argVal(args[1]); for (let k = 0; k < n; k++) r.items.push(v instanceof Rec ? Object.assign(this.copyObj(v), { owner: r }) : v); }
      else if (args.length > 2) this.err(`no std::${base} constructor takes ${args.length} arguments here`, opts.line);
      return r;
    }
    if (ADT_TYPES.has(base) && !this.classes.has(base)) {
      const r = this.newRec('adt', base); r.items = []; r.adt = base; r.onHeap = !!opts.onHeap; r.label = opts.label || null;
      if (args.length === 1) {
        const src = this.argVal(args[0]);
        if (src instanceof Rec && src.kind === 'adt') r.items = src.items.slice();
        else this.err(`no matching ${base} constructor for this argument`, opts.line);
      } else if (args.length > 1) this.err(`no ${base} constructor takes ${args.length} arguments`, opts.line);
      if (!opts.noCount && this.inUser()) this.stats.adt[base] = (this.stats.adt[base] || 0) + 1;
      return r;
    }
    if (/Exception$/.test(base) && !this.classes.has(base)) {
      const r = this.newRec('exc', base);
      r.msg = args.length ? this.str(this.argVal(args[0])) : base;
      return r;
    }
    const c = this.classes.get(base);
    if (!c) this.err(`unknown class '${base}'`, opts.line);
    const r = this.newRec('obj', base); r.onHeap = !!opts.onHeap; r.label = opts.label || null;
    r.tbind = this.bindTemplate(c, t);
    // every template parameter gets its own argument here (also int, double ...), so a field typed T1 never picks up the caller's binding
    const fullB = c.tparams && c.tparams.length ? new Map(c.tparams.map((n, i) => [n, t.args && t.args[i] && t.args[i].num === undefined ? t.args[i] : (c.tdefaults || [])[i]]).filter(([, a]) => a && a.num === undefined)) : null;
    const fType = ft => { const b = r.tbind && r.tbind.has(ft.base) ? r.tbind.get(ft.base) : fullB && fullB.has(ft.base) ? fullB.get(ft.base) : null; return b ? Object.assign({}, b, { ptr: (b.ptr || 0) + (ft.ptr || 0) }) : ft; };
    for (const f0 of c.fields) {
      const f = r.tbind || (fullB && fullB.size) ? Object.assign({}, f0, { type: fType(f0.type) }) : f0;
      if (f.arr) {
        const n = this.toNum(this.eval(f.arr[0]), f.line);
        const a = this.newRec('arr', f.type.base); a.cells = new Array(n).fill(UNINIT); a.owner = r; a.label = f.name;
        r.fields[f.name] = a;
      } else if (this.isClassType(f.type)) {
        r.fields[f.name] = this.construct(f.type, [], { line: opts.line, noCount: true, label: f.name });
        r.fields[f.name].owner = r;
      } else r.fields[f.name] = (opts.valueInit || (this.resolveType(f.type).base === 'string' && !this.resolveType(f.type).ptr)) ? this.defaultValue(f.type, true) : UNINIT;
    }
    if (opts.brace) {
      if (opts.brace.length > c.fields.length) this.err(`too many initializers for ${base}`, opts.line);
      opts.brace.forEach((a, i) => { const f = c.fields[i]; r.fields[f.name] = this.coerce(f.type, this.argVal(a), f.name, opts.line); });
      return r;
    }
    const ctors = (c.methods.get(base) || []).filter(f => !f.proto || f.body);
    const declared = c.methods.get(base) || [];
    if (!declared.length) {
      if (args.length === 0) { for (const f of c.fields) if (f.init && !f.arr) r.fields[f.name] = this.coerce(f.type, this.eval(f.init), f.name); return r; }
      if (args.length === 1) { const src = this.argVal(args[0]); if (src instanceof Rec && src.cls === base) { this.memberwiseCopy(r, src); return r; } }
      this.err(`no constructor of '${base}' takes ${args.length} argument(s)`, opts.line);
    }
    if (args.length === 1) {   // implicit copy constructor when the class declares none taking (const X&)
      const src = this.argVal(args[0]);
      const hasCopy = declared.some(f => f.params.length >= 1 && f.params.slice(1).every(p => p.def) && this.resolveType(f.params[0].type).base === base && !this.resolveType(f.params[0].type).ptr);
      if (src instanceof Rec && src.kind === 'obj' && src.cls === base && !hasCopy && !declared.some(f => f.params.length >= 1 && f.params.slice(1).every(p => p.def) && this.isClassType(f.params[0].type) && this.resolveType(f.params[0].type).base === base)) { this.memberwiseCopy(r, src); return r; }
    }
    const ctor = this.findMethod(base, base, args.length, opts.line, false, args.map(a => this.argVal(a)));
    for (const f of c.fields) if (f.init && !f.arr) r.fields[f.name] = this.coerce(f.type, this.eval(f.init), f.name);
    this.invoke(ctor, r, args, opts.line);
    return r;
  }
  memberwiseCopy(dst, src) {
    for (const k in src.fields) {
      const v = src.fields[k];
      if (v instanceof Rec && !(v.onHeap)) dst.fields[k] = this.copyObj(v, { label: k, owner: dst });
      else dst.fields[k] = v;
    }
  }
  copyObj(src, opts = {}) {
    if (src.kind === 'adt') { const r = this.newRec('adt', src.cls); r.adt = src.adt; r.stl = src.stl; r.elemT = src.elemT; for (const k of ['assoc', 'isMap', 'sorted', 'keyT', 'valT', 'greater']) if (src[k] !== undefined) r[k] = src[k]; r.items = src.items.map(x => x instanceof Rec && (x.kind === 'obj' || x.kind === 'adt') ? Object.assign(this.copyObj(x), { owner: r }) : x); r.label = opts.label || null; if (opts.owner) r.owner = opts.owner; return r; }
    if (src.kind === 'arr') { const r = this.newRec('arr', src.cls); r.cells = src.cells.slice(); r.label = opts.label || null; if (opts.owner) r.owner = opts.owner; return r; }
    if (src.kind === 'exc') return src;
    if (src.builtinFunctor) { const r = this.newRec('obj', src.cls); r.builtinFunctor = src.builtinFunctor; r.label = opts.label || null; if (opts.owner) r.owner = opts.owner; return r; }
    const c = this.classes.get(src.cls);
    const cc = (c.methods.get(src.cls) || []).find(f => f.params.length === 1 && f.params[0].type.base === src.cls && f.params[0].type.ref && f.body);
    if (cc) {
      const r = this.newRec('obj', src.cls); r.label = opts.label || null; r.tbind = src.tbind; if (opts.owner) r.owner = opts.owner;
      for (const f0 of c.fields) {
        const f = r.tbind && r.tbind.has(f0.type.base) ? Object.assign({}, f0, { type: Object.assign({}, r.tbind.get(f0.type.base), { ptr: f0.type.ptr || 0 }) }) : f0;
        if (f.arr) { const n = src.fields[f.name].cells.length; const a = this.newRec('arr', f.type.base); a.cells = new Array(n).fill(UNINIT); a.owner = r; a.label = f.name; r.fields[f.name] = a; }
        else if (this.isClassType(f.type)) { r.fields[f.name] = this.construct(f.type, [], { noCount: true, label: f.name }); r.fields[f.name].owner = r; }
        else r.fields[f.name] = UNINIT;
      }
      this.invoke(cc, r, [{ lv: this.objLV(src) }], opts.line);
      return r;
    }
    const r = this.newRec('obj', src.cls); r.label = opts.label || null; if (opts.owner) r.owner = opts.owner; r.tbind = src.tbind;
    this.memberwiseCopy(r, src);
    return r;
  }
  assignObj(dst, src, line) {
    if (dst === src) {
      if (dst.kind === 'obj') { const op = this.findMethod(dst.cls, 'operator=', 1, line, true); if (op) this.invoke(op, dst, [{ lv: this.objLV(src) }], line); }
      return;
    }
    if (dst.kind === 'adt') { if (src.kind !== 'adt') this.err('cannot assign a different type to a Stack/Queue', line); dst.items = src.items.slice(); return; }
    if (dst.kind === 'obj') {
      if (src.kind !== 'obj' || src.cls !== dst.cls) this.err(`cannot assign a ${src.cls} to a ${dst.cls}`, line);
      const op = this.findMethod(dst.cls, 'operator=', 1, line, true);
      if (op) { this.invoke(op, dst, [{ lv: this.objLV(src) }], line); }
      else this.memberwiseCopy(dst, src);
      if (src.temp) this.destroy(src);
      return;
    }
    this.err('this assignment is not supported', line);
  }
  destroy(rec) {
    if (rec.dead || rec.deleted) return;
    if (rec.kind === 'obj') {
      const c = this.classes.get(rec.cls);
      const d = c && (c.methods.get('~' + rec.cls) || []).find(f => f.body);
      if (d) this.invoke(d, rec, [], d.line);
      for (const k in rec.fields) { const v = rec.fields[k]; if (v instanceof Rec && v.owner === rec) this.destroy(v); }
    }
    rec.dead = true;
  }

  // ---------------- lvalues ----------------
  slotLV(sl) {
    const I = this;
    return {
      get() { return sl.ref ? sl.ref.get() : sl.value; },
      set(v, line) {
        if (sl.ref) return sl.ref.set(v, line);
        if (sl.type && sl.type.cnst && !sl.type.ptr && sl.inited) I.err(`assignment of read-only variable '${sl.name}'`, line);
        sl.value = I.coerce(sl.type, v, sl.name, line);
      },
      type: sl.ref ? sl.ref.type : sl.type, name: sl.name, slot: sl
    };
  }
  fieldLV(rec, name, line, exprNode) {
    const I = this;
    if (rec.kind === 'adt') this.err(`the internals of ${rec.adt} are not accessible; use only its interface (${rec.adt === 'Stack' ? 'push/pop/peek/isEmpty' : 'enqueue/dequeue/peek/isEmpty'})`, line);
    if (rec.kind === 'exc') { if (name === 'error') { const box = new Str(rec.msg || ''); return { get: () => box, set: () => this.err('do not assign to the exception\'s error member here', line), type: { base: 'string', ptr: 0 }, name, rec }; } this.err(`this exception object has no field '${name}' (these exceptions have the public string 'error', and what())`, line); }
    if (!Object.prototype.hasOwnProperty.call(rec.fields, name)) {
      const c = this.classes.get(rec.cls);
      if (c && c.methods.has(name)) this.err(`'${name}' is a member function; call it as '${name}()'`, line);
      const fl = c ? c.fields.map(f => f.name).join(', ') : '';
      this.err(`'${rec.cls}' has no member named '${name}' (members: ${fl})`, line);
    }
    const c = this.classes.get(rec.cls);
    const fdef = c.fields.find(f => f.name === name);
    return {
      get() {
        if (rec.deleted) I.err(`Invalid read (use after delete): ${exprNode ? exprStr(exprNode) : name} — node #${rec.id} was already deleted (dangling pointer)`, line, 'segfault');
        return rec.fields[name];
      },
      set(v, ln) {
        if (rec.deleted) I.err(`Invalid write (use after delete): ${exprNode ? exprStr(exprNode) : name} — node #${rec.id} was already deleted`, ln || line, 'segfault');
        const fr = I.curFrame();
        if (fr && fr.fn.isConst && fr.thisRec === rec) I.err(`assignment of member '${name}' in a const member function`, ln || line);
        if (fdef.arr) I.err(`invalid array assignment: ${name}`, ln || line);
        const nv = I.coerce(fdef.type, v, name, ln || line);
        if (c.isNode && !fdef.type.ptr && rec.onHeap && I.inUser()) I.stats.dataWrites++;
        rec.fields[name] = nv;
      },
      type: fdef.type, name, rec
    };
  }
  cellLV(arr, i, line, exprNode) {
    const I = this;
    if (!Number.isInteger(i)) this.err('array index must be an integer', line);
    if (i < 0 || i >= arr.cells.length) this.err(`Out-of-bounds array access: index ${i}, array size ${arr.cells.length}${exprNode ? ' (' + exprStr(exprNode) + ')' : ''}`, line, 'segfault');
    return {
      get() { if (arr.deleted) I.err('access to a deleted array', line, 'segfault'); return arr.cells[i]; },
      set(v, ln) { if (arr.deleted) I.err('access to a deleted array', ln || line, 'segfault'); arr.cells[i] = I.coerce(arr.elemT || (arr.cls === 'ptr' ? { base: 'void', ptr: 1 } : { base: arr.cls, ptr: 0 }), v, 'array element', ln || line); },
      type: { base: arr.cls, ptr: 0 }, name: 'cell'
    };
  }
  objLV(rec) {
    const I = this;
    return {
      get() { return rec; },
      set(v, line) { if (!(v instanceof Rec)) I.err(rec.starTrap ? `cannot assign ${I.descVal(v)} to '${rec.label}' — ` + rec.starTrap : `cannot assign ${I.descVal(v)} to an object`, line, rec.starTrap ? 'compile' : undefined); I.assignObj(rec, v, line); },
      type: { base: rec.cls, ptr: 0 }, name: rec.label || ('#' + rec.id), rec, isObj: true
    };
  }
  derefLV(v, ptrExpr, fullExpr, line) {
    const ps = ptrExpr ? exprStr(ptrExpr) : 'pointer';
    const fs = fullExpr ? exprStr(fullExpr) : '*' + ps;
    if (v === null) this.err(`Segmentation fault: dereferencing NULL in ${fs}   (${ps} is NULL)`, line, 'segfault');
    if (v === UNINIT) this.err(`Use of uninitialized pointer in ${fs}   (${ps} was never assigned)`, line, 'segfault');
    if (v instanceof LvPtr) return v.lv;
    if (v instanceof StlIt) return this.itElem(v, line, ps);
    if (v instanceof Ptr) {
      const r = v.rec;
      if (r.deleted) this.err(`Invalid read (use after delete) in ${fs}   (${ps} → #${r.id}, which was deleted)`, line, 'segfault');
      if (r.dead) this.err(`access to a destroyed local object in ${fs}`, line, 'segfault');
      if (r.kind === 'arr') return this.cellLV(r, v.off, line, fullExpr);
      return this.objLV(r);
    }
    if (v instanceof Rec) this.err(`'${ps}' is an object, not a pointer — use '.' instead of '*' or '->'`, line);
    this.err(`'${ps}' is not a pointer (${this.descVal(v)}); cannot dereference`, line);
  }
  // best effort: is this expression of type double? (numbers carry no type at run time)
  // ---- static integer kind of an expression (i32 / u32 / i64 / u64 / dbl, or null when unknown) ----
  tyOf(e) {
    if (!e) return null;
    switch (e.k) {
      case 'id': { const lv = this.lookup(e.name, e.line, true); return lv && lv.type || null; }
      case 'mem': { let ft = null, n = 0; for (const [, c] of this.classes) for (const f of c.fields) if (f.name === e.name) { const k = this.kindOfType(f.type); if (n && k !== this.kindOfType(ft)) return null; ft = f.type; n++; } return ft; }
      case 'idx': { const t = this.tyOf(e.e); if (!t) return null; if (t.ptr > 0) return Object.assign({}, t, { ptr: t.ptr - 1 }); if (t.args && t.args[0]) return t.args[0]; if (t.base === 'string') return { base: 'char', ptr: 0 }; return t; }
      case 'deref': { const t = this.tyOf(e.e); return t && t.ptr > 0 ? Object.assign({}, t, { ptr: t.ptr - 1 }) : null; }
      case 'cast': case 'ctor': return e.type || null;
      case 'call': { const n = e.f && (e.f.k === 'id' || e.f.k === 'mem' ? e.f.name : null); if (!n) return null;
        if (e.f.k !== 'id' && ['size', 'length', 'count', 'capacity'].includes(n)) return { base: 'int', ptr: 0, ik: 'u64' };
        let rt = null, n2 = 0; const add = (g) => { if (!g || !g.ret) return true; const k = this.kindOfType(g.ret); if (n2 && k !== this.kindOfType(rt)) return false; rt = g.ret; n2++; return true; };
        if (e.f.k === 'id') { for (const g of this.funcs.get(n) || []) if (!add(g)) return null; }
        else for (const [, c] of this.classes) for (const g of c.methods.get(n) || []) if (!add(g)) return null;
        return rt; }
    }
    return null;
  }
  kindOfType(t) {
    if (!t) return null;
    try { t = this.resolveType(t); } catch (z) { return null; }
    if (!t || t.ptr) return null;
    if (t.base === 'int') return t.ik || 'i32';
    if (t.base === 'char' || t.base === 'bool' || t.base === 'short') return 'i32';
    if (t.base === 'double' || t.base === 'float') return 'dbl';
    return null;
  }
  ikOf(e) {
    if (!e) return null;
    switch (e.k) {
      case 'num': return e.ik || (e.dbl ? 'dbl' : 'i32');
      case 'chr': case 'bool': return 'i32';
      case 'bin': {
        if (['==', '!=', '<', '>', '<=', '>=', '&&', '||'].includes(e.op)) return 'i32';
        if (e.op === '<<' || e.op === '>>') return this.ikOf(e.l);
        return ikCommon(this.ikOf(e.l), this.ikOf(e.r));
      }
      case 'un': return e.op === '!' ? 'i32' : this.ikOf(e.e);
      case 'tern': return ikCommon(this.ikOf(e.a), this.ikOf(e.b));
      case 'assign': case 'pre': case 'post': return this.ikOf(e.k === 'assign' ? e.l : e.e);
    }
    return this.kindOfType(this.tyOf(e));
  }
  // exact integer arithmetic in the C++ type of the expression (used past 2^53, and for bit operations on unsigned / 64-bit values)
  arithBig(op, x, y, line, e) {
    let K = this.ikOf(e);
    if (K === 'dbl' || (typeof x === 'number' && !Number.isInteger(x)) || (typeof y === 'number' && !Number.isInteger(y))) {
      if (op === '%' || op === '&' || op === '|' || op === '^' || op === '<<' || op === '>>') return undefined;
      x = Number(x); y = Number(y);
      return op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : x / y;
    }
    const shift = op === '<<' || op === '>>';
    let X = BigInt(K ? wrapInt(x, K) : x), Y = BigInt(K && !shift ? wrapInt(y, K) : y);
    let R;
    switch (op) {
      case '+': R = X + Y; break; case '-': R = X - Y; break; case '*': R = X * Y; break;
      case '/': if (Y === 0n) this.err(`Floating point exception: division by zero in ${exprStr(e)}`, line, 'segfault'); R = X / Y; break;
      case '%': if (Y === 0n) this.err(`Floating point exception: modulo by zero in ${exprStr(e)}`, line, 'segfault'); R = X % Y; break;
      case '&': R = X & Y; break; case '|': R = X | Y; break; case '^': R = X ^ Y; break;
      case '<<': R = X << (Y & 63n); break; case '>>': R = X >> (Y & 63n); break;
      default: return undefined;
    }
    if (K) return wrapInt(R, K);
    return R >= -9223372036854775808n && R < 18446744073709551616n ? normBig(R) : wrapInt(R, 'u64');
  }
  isDoubleExpr(e) {
    if (!e) return false;
    const isD = t => t && !t.ptr && this.resolveType(t).base === 'double';
    switch (e.k) {
      case 'num': return !!e.dbl;
      case 'cast': return isD(e.type);
      case 'ctor': return isD(e.type);   // double(x)
      case 'id': { const lv = this.lookup(e.name, e.line, true); return !!(lv && isD(lv.type)); }
      case 'mem': { let d = false, i = false; for (const [, c] of this.classes) for (const f of c.fields) if (f.name === e.name) { if (isD(f.type)) d = true; else i = true; } return d && !i; }
      case 'idx': return this.isDoubleExpr(e.e) || (e.e && e.e.k === 'id' && (() => { const lv = this.lookup(e.e.name, e.line, true); return !!(lv && lv.type && lv.type.args && isD(lv.type.args[0])); })());
      case 'bin': return ['+', '-', '*', '/'].includes(e.op) && (this.isDoubleExpr(e.l) || this.isDoubleExpr(e.r));
      case 'tern': return this.isDoubleExpr(e.a) || this.isDoubleExpr(e.b);
      case 'call': { const n = e.f && (e.f.k === 'id' ? e.f.name : e.f.k === 'mem' ? e.f.name : null); if (!n) return false; let d = false, i = false;
        for (const g of this.funcs.get(n) || []) if (isD(g.ret)) d = true; else i = true;
        for (const [, c] of this.classes) for (const g of c.methods.get(n) || []) if (isD(g.ret)) d = true; else i = true;
        if (['sqrt', 'pow', 'log', 'log2', 'log10', 'floor', 'ceil', 'dist', 'heron'].includes(n) && !i) d = true;
        return d && !i; }
    }
    return false;
  }
  lookup(name, line, quiet) {
    const fr = this.curFrame();
    if (fr) {
      for (let i = fr.scopes.length - 1; i >= 0; i--) { const sl = fr.scopes[i].get(name); if (sl) return this.slotLV(sl); }
      if (fr.thisRec && fr.thisRec.kind === 'obj' && Object.prototype.hasOwnProperty.call(fr.thisRec.fields, name)) return this.fieldLV(fr.thisRec, name, line);
    }
    const g = this.globals.get(name);
    if (g) return this.slotLV(g);
    if (quiet) return null;
    if (name === 'nullptr' || name === 'NULL') return null;
    if (name === 'cout' || name === 'cerr') return { get: () => OSTREAM, set: () => {}, type: { base: 'ostream', ptr: 0 }, name };
    if (this.funcs.has(name)) this.err(`'${name}' is a function; call it as '${name}(...)'`, line);
    const fr2 = this.curFrame();
    if (fr2 && fr2.thisRec) { const c = this.classes.get(fr2.thisRec.cls); if (c && c.methods.has(name)) this.err(`'${name}' is a member function; call it as '${name}()'`, line); }
    this.err(`'${name}' was not declared in this scope`, line, 'compile');
  }

  // ---------------- expressions ----------------
  eval(e) {
    switch (e.k) {
      case 'num': return e.v;
      case 'chr': return e.v;
      case 'str': return new Str(e.v);
      case 'bool': return e.v;
      case 'null': return null;
      case 'this': { const fr = this.curFrame(); if (!fr || !fr.thisRec) this.err("invalid use of 'this' outside a member function", e.line); return new Ptr(fr.thisRec); }
      case 'id': {
        if (e.name === 'cout' || e.name === 'cerr') return OSTREAM;
        if (e.name === 'endl') return ENDL;
        if (e.name === 'boolalpha') return BOOLALPHA;
        if (e.name === 'noboolalpha') return NOBOOLALPHA;
        if (e.name === 'fixed') return FIXED;
        if (CLIMITS[e.name] !== undefined) { const lv = this.lookup(e.name, e.line, true); return lv ? lv.get() : CLIMITS[e.name]; }
        return this.lookup(e.name, e.line).get();
      }
      case 'bin': return this.evalBin(e);
      case 'assign': return this.evalAssign(e);
      case 'un': {
        const v = this.eval(e.e);
        if (e.op === '!') return !this.toBool(v, e.line, exprStr(e.e));
        if (e.op === '-') { const n = this.toNum(v, e.line, exprStr(e.e), true); if (typeof n === 'bigint') { const K = this.ikOf(e.e); return K && K !== 'dbl' ? wrapInt(-n, K) : normBig(-n); } if (n > 0 && Number.isInteger(n) && this.ikOf(e.e) === 'u32') return wrapInt(-n, 'u32'); return -n; }
        if (e.op === '+') return this.toNum(v, e.line, exprStr(e.e), true);
        if (e.op === '~') { const n = this.toNum(v, e.line, exprStr(e.e), true); const K = this.ikOf(e.e); if (typeof n === 'bigint' || (K && K !== 'i32' && K !== 'dbl') || n > 2147483647 || n < -2147483648) return wrapInt(~BigInt(n), K && K !== 'dbl' && K !== 'i32' ? K : (n > 2147483647 || typeof n === 'bigint' ? 'u64' : 'i32')); return ~n; }
        break;
      }
      case 'pre': case 'post': {
        const lv = this.evalLV(e.e);
        const old = lv.get();
        let nv;
        if (old instanceof StlIt) nv = new StlIt(old.rec, old.i + (e.op === '++' ? 1 : -1) * (old.rev ? -1 : 1), old.rev);
        else if (old instanceof Ptr) {
          if (old.rec.kind !== 'arr') this.err(`'${exprStr(e.e)}${e.op}' does not move along a linked list: nodes are not adjacent in memory. Use '${exprStr(e.e)} = ${exprStr(e.e)}->next'`, e.line);
          nv = new Ptr(old.rec, old.off + (e.op === '++' ? 1 : -1));
        } else if (old === null) this.err(`${e.op} on a NULL pointer`, e.line, 'segfault');
        else if (typeof old === 'string') nv = String.fromCharCode(old.charCodeAt(0) + (e.op === '++' ? 1 : -1));
        else if (typeof old === 'bigint') nv = normBig(old + (e.op === '++' ? 1n : -1n));
        else { nv = this.toNum(old, e.line, exprStr(e.e)) + (e.op === '++' ? 1 : -1); if (!Number.isSafeInteger(nv) && Number.isInteger(old)) nv = normBig(BigInt(old) + (e.op === '++' ? 1n : -1n)); }
        lv.set(nv, e.line);
        return e.k === 'pre' ? lv.get() : old;
      }
      case 'deref': {
        const v = this.eval(e.e);
        return this.derefLV(v, e.e, e, e.line).get();
      }
      case 'addr': {
        if (e.e.k === 'deref') return this.eval(e.e.e);
        const lv = this.evalLV(e.e);
        if (lv.isObj) return new Ptr(lv.rec);
        const v = lv.get();
        if (v instanceof Rec && !lv.slot?.ref && lv.slot) return new Ptr(v);
        if (v instanceof Rec && lv.rec === undefined && !(lv.slot)) return new Ptr(v);
        if (v instanceof Rec) return new Ptr(v);
        return new LvPtr(lv, '&' + exprStr(e.e));
      }
      case 'tern': return this.toBool(this.eval(e.c), e.line, exprStr(e.c)) ? this.eval(e.a) : this.eval(e.b);
      case 'call': return this.evalCall(e);
      case 'mem': {
        const obj = this.memBase(e);
        if (obj.kind === 'adt') this.err(`${obj.adt}.${e.name}: ${obj.adt} members are not accessible; did you mean the call '${e.name}()'?`, e.line);
        return this.fieldLV(obj, e.name, e.line, e).get();
      }
      case 'idx': return this.idxLV(e).get();
      case 'new': return this.evalNew(e);
      case 'delete': return this.evalDelete(e);
      case 'ctor': {
        const t = this.resolveType(e.type);
        if (!this.isClassType(t)) {
          if (e.args.length === 0) return this.defaultValue(t, true);
          if (t.base === 'string' && !t.ptr && e.args.length === 2) {   // string(count, ch)
            const n = this.toNum(this.eval(e.args[0]), e.line), c = this.eval(e.args[1]);
            return new Str((typeof c === 'string' ? c : String.fromCharCode(this.toNum(c, e.line))).repeat(Math.max(0, n)));
          }
          return this.coerce(t, this.eval(e.args[0]), typeStr(t), e.line);
        }
        const r = this.construct(t, e.brace ? [] : e.args.map(a => this.prepArgFree(a)), { line: e.line, brace: e.brace ? e.args.map(a => ({ v: this.eval(a) })) : null });
        r.temp = true;
        return r;
      }
      case 'cast': {
        const v = this.eval(e.e);
        const t = this.resolveType(e.type);
        if (t.ptr) return v;
        if (t.base === 'int') return Math.trunc(this.toNum(v, e.line));
        if (t.base === 'char') return typeof v === 'string' ? v : String.fromCharCode(this.toNum(v, e.line));
        if (t.base === 'double') return this.toNum(v, e.line);
        if (t.base === 'bool') return this.toBool(v, e.line);
        return v;
      }
      case 'comma': this.eval(e.l); return this.eval(e.r);
      case 'scope': {   // enumerators: Class::EMPTY, Color::RED (enum class)
        const g = this.globals.get(e.cls + '::' + e.name) || this.globals.get(e.name);
        if (g && g.type && g.type.enumConst) return this.slotLV(g).get();
        if (e.name === 'npos' && (e.cls === 'string' || e.cls === 'std')) return -1;   // string::find gives -1 here when not found
        const sc = this.classes.get(e.cls), sf = sc && sc.fields.find(f => f.name === e.name && f.isStatic && f.init);
        if (sf) { const key = e.cls + '::' + e.name; this.staticVals = this.staticVals || new Map(); if (!this.staticVals.has(key)) this.staticVals.set(key, this.coerce(sf.type, this.eval(sf.init), e.name, e.line)); return this.staticVals.get(key); }   // static const int CAP = 10;
        this.err(`'${e.cls}::${e.name}' is not supported here (only static member calls, static constants and enum values)`, e.line);
      }
      case 'brace': return new BraceVal(e.args.map(a => { const v = this.eval(a); return v instanceof Rec && v.kind !== 'exc' && !v.temp ? this.copyObj(v) : v; }));
      case 'lambda': { const fr = this.curFrame(); return new Closure(e.fn, fr ? fr.scopes.slice() : [], fr ? fr.thisRec : null); }
    }
    this.err('unsupported expression: ' + e.k, e.line);
  }
  memBase(e) {
    if (e.arrow) {
      const pv = this.eval(e.e);
      if (pv instanceof StlIt) { const el = this.itElem(pv, e.line, exprStr(e.e)).get(); if (el instanceof Rec) return el; this.err(`'${exprStr(e.e)}->' : the element is ${el instanceof Ptr || el === null ? 'a pointer — write (*' + exprStr(e.e) + ')->' + e.name : 'not an object'}`, e.line); }
      if (pv instanceof Rec) this.err(`'${exprStr(e.e)}' is an object, not a pointer: use '.' instead of '->' → ${exprStr(e.e)}.${e.name}`, e.line);
      const lv = this.derefLV(pv, e.e, e, e.line);
      const obj = lv.get();
      if (!(obj instanceof Rec)) this.err(`'${exprStr(e.e)}' does not point to a class object; cannot use '->'`, e.line);
      return obj;
    }
    const v = this.eval(e.e);
    if (v instanceof Ptr || v instanceof LvPtr) this.err(`'${exprStr(e.e)}' is a pointer: use '->' instead of '.' → ${exprStr(e.e)}->${e.name}`, e.line);
    if (v === null) this.err(`'${exprStr(e.e)}' is a pointer (currently NULL): use '->' instead of '.' — and it is NULL anyway`, e.line, 'segfault');
    if (v === UNINIT) this.err(`'${exprStr(e.e)}' is uninitialized`, e.line);
    if (!(v instanceof Rec)) this.err(`'${exprStr(e.e)}' is not an object; cannot use '.${e.name}'`, e.line);
    return v;
  }
  idxLV(e) {
    const b = this.eval(e.e);
    if (b instanceof Rec && b.kind === 'adt' && b.assoc) {
      if (!b.isMap) this.err(`std::${b.adt} has no operator[] — use find / count`, e.line, 'compile');
      const k = this.assocKey(b, this.eval(e.i), e.line);
      let f = this.assocFind(b, k, e.line);
      if (!f.found) { const r = this.assocInsert(b, this.assocPair(b, k, undefined, e.line), e.line); f = { i: r.i }; }
      return this.fieldLV(b.items[f.i], 'second', e.line);
    }
    if (b instanceof Rec && b.kind === 'obj') {
      const c = this.classes.get(b.cls);
      if (c && c.methods.has('operator[]')) {
        const m = this.findMethod(b.cls, 'operator[]', 1, e.line);
        const v = this.invoke(m, b, this.prepArgs(m, [e.i], e.line, b), e.line);
        if (v instanceof Rec) return this.objLV(v);
        const sl = { value: v }; return { get: () => sl.value, set: (nv) => { sl.value = nv; }, type: m.ret || { base: 'auto', ptr: 0 }, name: 'temporary' };
      }
    }
    const i = this.toNum(this.eval(e.i), e.line, exprStr(e.i));
    if (b instanceof Rec && b.kind === 'arr') return this.cellLV(b, i, e.line, e);
    if (b instanceof Ptr) {
      if (b.rec.kind !== 'arr') this.err(`'${exprStr(e.e)}' is a node pointer; it cannot be indexed with []. To reach the i-th element of a linked list you must walk with a loop`, e.line);
      if (b.rec.deleted) this.err('access to a deleted array', e.line, 'segfault');
      return this.cellLV(b.rec, b.off + i, e.line, e);
    }
    if (b instanceof Str) {
      const I = this;
      if (i < 0 || i > b.s.length) this.err(`string index out of range: ${i}`, e.line, 'segfault');
      return { get() { return i === b.s.length ? '\0' : b.s[i]; }, set() { I.err('modifying a string character is not supported here', e.line); }, type: { base: 'char', ptr: 0 } };
    }
    if (b === null) this.err(`indexing a NULL pointer: ${exprStr(e)}`, e.line, 'segfault');
    if (b instanceof Rec && b.kind === 'adt' && b.stl && b.adt === 'vector') {
      if (i < 0 || i >= b.items.length) this.err(`vector index ${i} out of range (size ${b.items.length})`, e.line, 'segfault');
      return this.itElem(new StlIt(b, i), e.line);
    }
    if (b instanceof Rec && b.kind === 'adt') this.err(`${b.stl ? 'std::list' : b.adt} cannot be indexed with [] — ${b.stl ? 'walk it with an iterator' : 'use only its interface'}`, e.line);
    this.err(`'${exprStr(e.e)}' cannot be indexed`, e.line);
  }
  evalLV(e, allowTemp) {
    switch (e.k) {
      case 'tern': return this.toBool(this.eval(e.c), e.line, exprStr(e.c)) ? this.evalLV(e.a, allowTemp) : this.evalLV(e.b, allowTemp);
      case 'id': {
        const lv = this.lookup(e.name, e.line);
        return lv;
      }
      case 'deref': return this.derefLV(this.eval(e.e), e.e, e, e.line);
      case 'mem': {
        const obj = this.memBase(e);
        return this.fieldLV(obj, e.name, e.line, e);
      }
      case 'idx': return this.idxLV(e);
      case 'pre': { this.eval(e); return this.evalLV(e.e); }
      case 'assign': { this.eval(e); return this.evalLV(e.l); }
      case 'this': if (!allowTemp) this.err("'this' cannot be assigned", e.line); break;
      case 'call': { this.lastRefLV = null; const v = this.eval(e); if (this.lastRefLV && !(v instanceof Rec)) { const lv = this.lastRefLV; this.lastRefLV = null; return lv; } if (v instanceof Rec && v.kind !== 'adt') return this.objLV(v); if (allowTemp) { const sl = { value: v }; return { get: () => sl.value, set: (nv) => { sl.value = nv; }, type: { base: 'auto', ptr: (v instanceof Ptr || v === null) ? 1 : 0 }, name: 'temporary' }; } break; }
    }
    if (allowTemp) {
      const v = this.eval(e);
      if (v instanceof Rec) return this.objLV(v);
      const sl = { name: 'temporary', type: { base: 'auto', ptr: (v instanceof Ptr || v === null) ? 1 : 0 }, value: v };
      return { get: () => sl.value, set: (nv) => { sl.value = nv; }, type: sl.type, name: 'temporary' };
    }
    this.err(`lvalue required: '${exprStr(e)}' is not a variable`, e.line);
  }
  str(v) {
    if (v instanceof Str) return v.s;
    if (typeof v === 'string') return v === '\0' ? '' : v;
    if (typeof v === 'boolean') return this.boolalpha ? (v ? 'true' : 'false') : (v ? '1' : '0');
    if (typeof v === 'number') return fmtNum(v, this.prec, this.fixedFmt);
    if (v === null) return '0';
    if (v instanceof Ptr) { if (v.rec.kind === 'arr' && v.rec.cstr) { let s = ''; for (let i = v.off; i < v.rec.cells.length && v.rec.cells[i] !== '\0'; i++) s += v.rec.cells[i]; return s; } return '0x' + (0x1000 + v.rec.id * 16).toString(16); }
    if (v === UNINIT) return '?';
    if (v === ENDL) return '\n';
    if (v instanceof Rec) this.err(`no operator<< for ${v.cls || 'object'}`, null);
    return String(v);
  }
  algRange(a, b) {   // [first, last) of one container or C array → { L, lo, hi, rec, rev, it(k) }
    if (a instanceof Rec && a.kind === 'arr') a = new Ptr(a, 0);
    if (b instanceof Rec && b.kind === 'arr') b = new Ptr(b, 0);
    if (a instanceof Ptr && b instanceof Ptr && a.rec === b.rec && a.rec && a.rec.kind === 'arr') { if (a.off < 0 || b.off > a.rec.cells.length || b.off < a.off) return null; return { L: a.rec.cells, lo: a.off, hi: b.off, rec: a.rec, rev: false, it: k => new Ptr(a.rec, k) }; }
    if (a instanceof StlIt && b instanceof StlIt && a.rec === b.rec && !a.rev === !b.rev) {
      if (!a.rev) return { L: a.rec.items, lo: a.i, hi: b.i, rec: a.rec, rev: false, it: k => new StlIt(a.rec, k) };
      return { L: a.rec.items, lo: b.i + 1, hi: a.i + 1, rec: a.rec, rev: true, it: k => new StlIt(a.rec, k, true) };
    }
    return null;
  }
  cmpVals(a, b, op, line, e) {
    if (a instanceof StlIt || b instanceof StlIt) {
      if (!(a instanceof StlIt && b instanceof StlIt)) this.err(`comparing an iterator with a non-iterator: ${exprStr(e)}`, line, 'compile');
      if (a.rec !== b.rec) this.err(`comparing iterators of two different containers: ${exprStr(e)}`, line);
      if (op === '==') return a.i === b.i; if (op === '!=') return a.i !== b.i;
      this.err('use == / != to compare list iterators', line, 'compile');
    }
    const isP = (x) => x === null || x instanceof Ptr || x instanceof LvPtr;
    const cstr = (x) => x instanceof Ptr && x.rec.kind === 'arr' && x.rec.cells.some(c => typeof c === 'string');
    if ((a instanceof Str && cstr(b)) || (b instanceof Str && cstr(a))) {   // std::string vs const char*
      const S = (x) => x instanceof Str ? x : this.coerce({ base: 'string', ptr: 0 }, x, 'string', line);
      return this.cmpVals(S(a), S(b), op, line, e);
    }
    if (isP(a) || isP(b)) {
      if (a === UNINIT || b === UNINIT) this.err(`comparison uses an uninitialized pointer: ${exprStr(e)}`, line);
      if (!(isP(a) || a === 0) || !(isP(b) || b === 0)) {
        this.err(`comparison between a pointer and a non-pointer: ${exprStr(e)} — did you mean to compare ->data?`, line);
      }
      const ka = a === 0 ? null : a, kb = b === 0 ? null : b;
      let eq;
      if (ka === null || kb === null) eq = ka === kb;
      else if (ka instanceof Ptr && kb instanceof Ptr) eq = ka.rec === kb.rec && ka.off === kb.off;
      else if (ka instanceof LvPtr && kb instanceof LvPtr) eq = ka.lv.slot && ka.lv.slot === kb.lv.slot;
      else eq = false;
      if (op === '==') return eq;
      if (op === '!=') return !eq;
      if (ka instanceof Ptr && kb instanceof Ptr && ka.rec === kb.rec) { const d = ka.off - kb.off; return { '<': d < 0, '>': d > 0, '<=': d <= 0, '>=': d >= 0 }[op]; }
      this.err('pointers into different objects cannot be ordered with < >', line);
    }
    if (a instanceof Rec || b instanceof Rec) {
      const r = a instanceof Rec ? a : b;
      if (a instanceof Rec && b instanceof Rec && a.stl && b.stl && (op === '==' || op === '!=')) {   // std::list / std::vector equality
        const eq = a.items.length === b.items.length && a.items.every((x, i) => this.cmpVals(x, b.items[i], '==', line, e));
        return op === '==' ? eq : !eq;
      }
      if (r.kind === 'obj' && a instanceof Rec && b instanceof Rec) {
        const m = this.findMethod(a.cls, 'operator' + op, 1, line, true);
        if (m) return this.toBool(this.invoke(m, a, [{ lv: this.objLV(b) }], line), line);
        const fm = (this.funcs.get('operator' + op) || []).find(g => g.body && g.params.length === 2);
        if (fm) return this.toBool(this.invoke(fm, null, [{ lv: this.objLV(a) }, { lv: this.objLV(b) }], line), line);
      }
      this.err(`no operator${op} for these objects: ${exprStr(e)}`, line);
    }
    if (a instanceof Str || b instanceof Str) {
      const sa = a instanceof Str ? a.s : this.str(a), sb = b instanceof Str ? b.s : this.str(b);
      return { '==': sa === sb, '!=': sa !== sb, '<': sa < sb, '>': sa > sb, '<=': sa <= sb, '>=': sa >= sb }[op];
    }
    const x = this.toNum(a, line, e && exprStr(e.l), true), y = this.toNum(b, line, e && exprStr(e.r), true);
    if (typeof x === 'bigint' || typeof y === 'bigint') return { '==': x == y, '!=': x != y, '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[op];
    return { '==': x === y, '!=': x !== y, '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[op];
  }
  arith(op, a, b, line, e) {
    if (a instanceof StlIt || b instanceof StlIt) {   // vector iterator arithmetic: it + n, it - n, it2 - it1
      if (a instanceof StlIt && b instanceof StlIt && op === '-') { if (a.rec !== b.rec) this.err('subtracting iterators of two different containers', line); return (a.i - b.i) * (a.rev ? -1 : 1); }
      const it = a instanceof StlIt ? a : b, n = this.toNum(a instanceof StlIt ? b : a, line);
      if (it.rec.adt !== 'vector') this.err(`'${exprStr(e)}': only vector iterators can jump with + / - (use ++ / -- or next())`, line, 'compile');
      if (op === '+' || (op === '-' && a instanceof StlIt)) return new StlIt(it.rec, it.i + (op === '+' ? n : -n) * (it.rev ? -1 : 1), it.rev);
      this.err(`'${exprStr(e)}' is not valid on an iterator`, line, 'compile');
    }
    if ((op === '+' || op === '-') && a instanceof Rec && a.kind === 'arr' && !(b instanceof Rec)) a = new Ptr(a, 0);   // arr + i
    if (op === '+' && b instanceof Rec && b.kind === 'arr' && !(a instanceof Rec)) { const t = a; a = new Ptr(b, 0); b = t; }   // i + arr
    if (op === '-' && b instanceof Rec && b.kind === 'arr' && (a instanceof Ptr || (a instanceof Rec && a.kind === 'arr'))) { b = new Ptr(b, 0); if (a instanceof Rec) a = new Ptr(a, 0); }   // p - arr
    if (a instanceof Ptr && (op === '+' || op === '-') && !(b instanceof Ptr)) {
      if (a.rec.kind !== 'arr') this.err(`pointer arithmetic on a node pointer: ${exprStr(e)} — walk the list with ->next`, line);
      const n = this.toNum(b, line);
      return new Ptr(a.rec, a.off + (op === '+' ? n : -n));
    }
    if (a instanceof Ptr && b instanceof Ptr && op === '-') { if (a.rec !== b.rec) this.err('subtracting pointers into different arrays', line); return a.off - b.off; }
    if (a instanceof Str && op === '+') return new Str(a.s + (typeof b === 'string' ? b : this.str(b)));
    if (b instanceof Str && op === '+') return new Str((typeof a === 'string' ? a : this.str(a)) + b.s);
    if (a === null || b === null || a instanceof Ptr || b instanceof Ptr) this.err(`arithmetic on a pointer: ${exprStr(e)} — forgot ->data?`, line);
    const x = this.toNum(a, line, exprStr(e.l), true), y = this.toNum(b, line, exprStr(e.r), true);
    if (typeof x === 'bigint' || typeof y === 'bigint') { const r = this.arithBig(op, x, y, line, e); if (r !== undefined) return r; }
    else if ((op === '&' || op === '|' || op === '^' || op === '<<' || op === '>>') && Number.isInteger(x) && Number.isInteger(y)) {
      const K = (x > 2147483647 || x < -2147483648 || y > 2147483647 || y < -2147483648) ? 'big' : this.ikOf(e);
      if (K && K !== 'i32' && K !== 'dbl') { const r = this.arithBig(op, x, y, line, e); if (r !== undefined) return r; }
    }
    const intish = Number.isInteger(x) && Number.isInteger(y) && !(e.l.dbl || e.r.dbl);
    if ((op === '+' || op === '-' || op === '*') && intish) {
      const r = op === '+' ? x + y : op === '-' ? x - y : x * y;
      if (Number.isSafeInteger(r)) { if (r < 0 || r > 2147483647) { const K = this.ikOf(e); if (K === 'u32' || K === 'u64' || K === 'i32') return wrapInt(r, K); } return r; }
      if (this.isDoubleExpr(e.l) || this.isDoubleExpr(e.r)) return r;
      const r2 = this.arithBig(op, x, y, line, e); return r2 === undefined ? r : r2;
    }
    switch (op) {
      case '+': return x + y;
      case '-': return x - y;
      case '*': return x * y;
      case '/': {
        const intDiv = intish && !(this.isDoubleExpr(e.l) || this.isDoubleExpr(e.r));   // 1.0 stored as 1 is still a double
        if (y === 0 && intDiv) this.err(`Floating point exception: division by zero in ${exprStr(e)}`, line, 'segfault');
        return intDiv ? Math.trunc(x / y) : x / y;
      }
      case '%': if (y === 0) this.err(`Floating point exception: modulo by zero in ${exprStr(e)}`, line, 'segfault'); return x % y;
      case '&': return x & y; case '|': return x | y; case '^': return x ^ y;
      case '<<': return x << y; case '>>': return x >> y;
    }
    this.err('unknown operator ' + op, line);
  }
  evalBin(e) {
    const op = e.op;
    if (op === '&&') return this.toBool(this.eval(e.l), e.line, exprStr(e.l)) && this.toBool(this.eval(e.r), e.line, exprStr(e.r));
    if (op === '||') return this.toBool(this.eval(e.l), e.line, exprStr(e.l)) || this.toBool(this.eval(e.r), e.line, exprStr(e.r));
    const a = this.eval(e.l);
    if (op === '>>' && a instanceof SStream) { this.streamRead(a, this.evalLV(e.r), e.line); return a; }
    if (op === '<<' && (a === OSTREAM || a instanceof SStream)) {
      const b = this.eval(e.r);
      if (b instanceof Rec && b.kind === 'obj') {
        const cands = (this.funcs.get('operator<<') || []).filter(g => g.body && g.params.length === 2);
        const pb = g => g.params[1].type && g.params[1].type.base;
        const fn = cands.find(g => pb(g) === b.cls) || cands.find(g => pb(g) !== 'pair' && !this.classes.has(pb(g)) && !['int', 'double', 'string', 'char', 'bool'].includes(pb(g)));
        if (!fn) this.err(`no match for 'operator<<' (operand types are 'std::ostream' and '${b.cls}')`, e.line, 'compile');
        this.invoke(fn, null, [{ v: a }, { lv: this.objLV(b) }], e.line);
        return a;
      }
      if (b === UNINIT) this.err(`printing an uninitialized value: ${exprStr(e.r)}`, e.line);
      if (b === BOOLALPHA) { this.boolalpha = true; return a; }
      if (b === NOBOOLALPHA) { this.boolalpha = false; return a; }
      if (b === FIXED) { this.fixedFmt = true; return a; }
      if (b && b.manip === 'prec') { this.prec = b.n; return a; }
      if (this.fixedFmt && typeof b === 'number' && Number.isInteger(b) && this.isDoubleExpr(e.r)) {   // a double that happens to be whole: 2.0000
        const t = b.toFixed(this.prec === undefined ? 6 : this.prec);
        if (a instanceof SStream) { a.buf += t; return a; }
        this.out += t; return OSTREAM;
      }
      if (a instanceof SStream) { a.buf += this.str(b); return a; }
      this.out += this.str(b);
      if (this.out.length > 20000) this.err('too much output (cout inside an infinite loop?)', e.line, 'timeout');
      return OSTREAM;
    }
    const b = this.eval(e.r);
    if (a instanceof Rec && a.kind === 'obj') {
      const m = this.findMethod(a.cls, 'operator' + op, 1, e.line, true);
      if (m) return this.invoke(m, a, [b instanceof Rec ? { lv: this.objLV(b) } : { v: b }], e.line);
      const fm = (this.funcs.get('operator' + op) || []).find(g => g.body && g.params.length === 2);
      if (fm) return this.invoke(fm, null, [{ lv: this.objLV(a) }, b instanceof Rec ? { lv: this.objLV(b) } : { v: b }], e.line);
    }
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) return this.cmpVals(a, b, op, e.line, e);
    return this.arith(op, a, b, e.line, e);
  }
  evalAssign(e) {
    const lv = this.evalLV(e.l);
    if (e.op === '=') {
      if (e.r.k === 'brace') {
        const cur = lv.get();
        if (cur instanceof Rec && cur.kind === 'obj') { const tmp = this.construct({ base: cur.cls, ptr: 0 }, [], { brace: e.r.args.map(a => ({ v: this.eval(a) })), line: e.line }); this.assignObj(cur, tmp, e.line); return cur; }
        if (cur instanceof Rec && cur.kind === 'adt' && cur.stl) { const tmp = this.fromBrace(lv.type ? this.resolveType(lv.type) : { base: cur.adt, args: null, ptr: 0 }, this.eval(e.r), lv.name, e.line); cur.items = tmp.items.map(x => x instanceof Rec ? Object.assign(x, { owner: cur }) : x); cur.hidx = null; return cur; }
        if (lv.type) { lv.set(this.fromBrace(this.resolveType(lv.type), this.eval(e.r), lv.name, e.line), e.line); return lv.get(); }
        this.err('this brace assignment is not supported here', e.line);
      }
      const v = this.eval(e.r);
      const lt = lv.type ? this.resolveType(lv.type) : null;
      if (lv.isObj || (lt && !lt.ptr && this.isClassType(lt))) {
        const dst = lv.get();
        let v2 = v;
        if (!(v instanceof Rec)) v2 = this.coerce(lt, v, lv.name, e.line);
        if (dst instanceof Rec && v2 instanceof Rec) { this.assignObj(dst, v2, e.line); return dst; }
      }
      lv.set(v, e.line);
      return lv.get();
    }
    const op = e.op.slice(0, -1);
    const cur = lv.get();
    const r = this.eval(e.r);
    const nv = this.arith(op, cur, r, e.line, { l: e.l, r: e.r, k: 'bin', op });
    lv.set(nv, e.line);
    return lv.get();
  }
  evalNew(e) {
    const t = this.resolveType(e.type);
    if (this.inUser()) { this.stats.news++; if (e.arr || t.ptr || !this.isClassType(t)) this.stats.newArrs = (this.stats.newArrs || 0) + 1; }
    if (e.arr) {
      const n = this.toNum(this.eval(e.arr), e.line);
      if (n < 0) this.err('array of negative size', e.line);
      const r = this.newRec('arr', t.ptr ? 'ptr' : t.base); r.elemT = t; r.cells = new Array(n).fill(UNINIT); r.onHeap = true; r.isArrAlloc = true; r.site = this.siteStack();
      if (e.zero && (t.ptr || !this.isClassType(t))) {
        if (e.init && e.init.length > n) this.err(`too many initializers for new ${t.base}[${n}]`, e.line);
        for (let k = 0; k < n; k++) r.cells[k] = e.init && k < e.init.length ? this.coerce(t, this.eval(e.init[k]), 'new', e.line) : this.defaultValue(t, true);
      }
      if (!t.ptr && this.isClassType(t)) { r.objArr = true; for (let k = 0; k < n; k++) { const o = this.construct(t, [], { line: e.line, noCount: true, label: '[' + k + ']' }); o.owner = r; r.cells[k] = o; } }
      this.addEv(`new ${t.base}[${n}] → #${r.id}`);
      return new Ptr(r, 0);
    }
    if (t.ptr || !this.isClassType(t)) {
      // new int / new int(5)
      const r = this.newRec('arr', t.ptr ? 'ptr' : t.base); r.elemT = t; r.cells = [e.args && e.args.length ? this.coerce(t, this.eval(e.args[0]), 'new', e.line) : (e.parens ? this.defaultValue(t, true) : UNINIT)]; r.onHeap = true; r.single = true; r.site = this.siteStack();
      return new Ptr(r, 0);
    }
    let r;
    if (e.brace) r = this.construct(t, [], { onHeap: true, brace: e.brace.map(a => ({ v: this.eval(a) })), line: e.line });
    else r = this.construct(t, e.args.map(a => this.prepArgFree(a)), { onHeap: true, line: e.line, valueInit: e.parens && e.args.length === 0 });
    r.onHeap = true; r.site = this.siteStack();
    this.addEv(`new ${t.base} → #${r.id}`);
    return new Ptr(r, 0);
  }
  evalDelete(e) {
    const v = this.eval(e.e);
    const s = exprStr(e.e);
    if (v === null) return UNINIT;
    if (v === UNINIT) this.err(`delete of an uninitialized pointer: ${s}`, e.line, 'segfault');
    if (!(v instanceof Ptr)) this.err(`'${s}' is not a pointer; cannot delete it`, e.line);
    const r = v.rec;
    if (r.deleted) this.err(`double free or corruption: #${r.id} was already deleted (${s})`, e.line, 'segfault');
    if (!r.onHeap) this.err(`free(): invalid pointer — '${s}' was not allocated with new`, e.line, 'segfault');
    if (v.off !== 0) this.err(`free(): invalid pointer — '${s}' points into the middle of an array`, e.line, 'segfault');
    if (r.isArrAlloc && !e.arr) this.err(`mismatched delete: '${s}' was allocated with new[]; use 'delete[] ${s}'`, e.line);
    if (!r.isArrAlloc && e.arr) this.err(`mismatched delete[]: '${s}' was allocated with new; use 'delete'`, e.line);
    if (r.kind === 'obj') {
      const c = this.classes.get(r.cls);
      const d = c && (c.methods.get('~' + r.cls) || []).find(f => f.body);
      if (d) this.invoke(d, r, [], e.line);
      for (const k in r.fields) { const fv = r.fields[k]; if (fv instanceof Rec && fv.owner === r) this.destroy(fv); }
    }
    if (r.objArr) for (const o of r.cells) if (o instanceof Rec) this.destroy(o);
    r.deleted = true; r.delStep = this.steps;
    this.stats.deletes++;
    this.addEv(`delete #${r.id}`);
    return UNINIT;
  }
  prepArgFree(a) { return { v: this.eval(a) }; }
  argVal(a) { return a.lv ? a.lv.get() : a.v; }
  resolveIn(rec, t) {   // a member's parameter type as the called object sees it (priority_queue<pair<…>>::push(const T &))
    this.callStack.push({ thisRec: rec, scopes: [] });
    try { return this.resolveType(t); } finally { this.callStack.pop(); }
  }
  prepArgs(fn, args, line, obj) {
    return args.map((a, i) => {
      const p = fn.params[i];
      if (!p) this.err(`too many arguments to '${fn.name}'`, line);
      const pt = obj ? this.resolveIn(obj, p.type) : this.resolveType(p.type);
      if (a.k === 'brace' || a.k === 'lambda') return { v: this.coerce(Object.assign({}, pt, { ref: false }), this.eval(a), p.name || 'argument', line) };
      if (pt.ref) {
        const lvK = x => ['id', 'deref', 'mem', 'idx'].includes(x.k) || (x.k === 'tern' && lvK(x.a) && lvK(x.b));
        const isLv = lvK(a);
        if (!isLv && !pt.cnst) {
          const v = this.eval(a);
          if (v instanceof Rec) return { lv: this.objLV(v) };
          this.err(`cannot bind non-const reference '${p.name}' (${typeStr(pt)}) to the temporary '${exprStr(a)}' — pass a variable`, line);
        }
        return { lv: this.evalLV(a, true) };
      }
      return { v: this.eval(a) };
    });
  }
  evalCall(e) {
    const f = e.f;
    if (f.k === 'id') {
      const name = f.name;
      const fr = this.curFrame();
      if (fr && fr.thisRec && fr.thisRec.kind === 'obj') {
        const c = this.classes.get(fr.thisRec.cls);
        if (c && c.methods.has(name) && !this.lookup(name, e.line, true)) {
          const m = this.findMethod(c.name, name, e.args.length, e.line, false, this.overloadVals(c, name, e.args));
          if (fr.fn.isConst && !m.isConst && !m.isCtor && !m.isStatic) this.err(`cannot call non-const member '${name}()' from a const member function`, e.line, 'compile');
          return this.invoke(m, fr.thisRec, this.prepArgs(m, e.args, e.line), e.line);
        }
      }
      {   // an in-class friend function sees its class's static members unqualified
        const ff = fr && fr.fn && ((fr.fn.friendOf && this.classes.get(fr.fn.friendOf)) || (!fr.thisRec && fr.fn.cls && this.classes.get(fr.fn.cls)));   // or a static member function
        if (ff && ff.methods.has(name)) { const m = this.findMethod(ff.name, name, e.args.length, e.line, false, this.overloadVals(ff, name, e.args)); return this.invoke(m, null, this.prepArgs(m, e.args, e.line), e.line); }
      }
      const list = this.funcs.get(name);
      if (list && list.length) {
        const ok = list.filter(g => g.params.length >= e.args.length && g.params.filter(p => !p.def).length <= e.args.length);
        if (!ok.length) this.err(`no matching function for call to '${name}' with ${e.args.length} argument(s)`, e.line);
        let fn = ok.find(g => g.body);
        if (!fn) this.err(`'${name}' is declared but never defined`, e.line);
        const bodies = ok.filter(g => g.body);
        if (bodies.length > 1) fn = this.rankOverloads(bodies, e.args.map(a => this.eval(a)))[0];   // overloads: pick by the argument types
        return this.invoke(fn, null, this.prepArgs(fn, e.args, e.line), e.line);
      }
      const bi = this.builtin(name, e);
      if (bi.found) return bi.v;
      const fv = this.lookup(name, e.line, true);
      if (fv) {   // a function object (functor): obj(a, b) calls obj.operator()(a, b)
        const o = fv.get();
        if (o instanceof Closure) return this.callClosure(o, this.prepArgs(o.fn, e.args, e.line), e.line);
        if (o instanceof Rec && o.kind === 'obj') {
          if (o.builtinFunctor) { if (e.args.length !== 2) this.err(`std::${o.builtinFunctor} takes 2 arguments`, e.line, 'compile'); const a = this.eval(e.args[0]), b = this.eval(e.args[1]); return this.cmpVals(a, b, o.builtinFunctor === 'less' ? '<' : '>', e.line, e); }
          const c = this.classes.get(o.cls);
          if (c && c.methods.has('operator()')) { const m = this.findMethod(o.cls, 'operator()', e.args.length, e.line); return this.invoke(m, o, this.prepArgs(m, e.args, e.line, o), e.line); }
          this.err(`'${name}' is a ${o.cls} object without operator() — it cannot be called like a function`, e.line, 'compile');
        }
        this.err(`'${name}' is a variable, not a function`, e.line);
      }
      this.err(`'${name}' was not declared in this scope`, e.line, 'compile');
    }
    if (f.k === 'scope') {
      const m = this.findMethod(f.cls, f.name, e.args.length, e.line);
      return this.invoke(m, null, this.prepArgs(m, e.args, e.line), e.line);
    }
    if (f.k === 'mem' && !f.arrow) {
      const base = this.eval(f.e);
      if (base instanceof Str) return this.strMethod(base, f.name, e, f);
      if (base === OSTREAM) return OSTREAM;
      if (base instanceof SStream) {
        if (f.name === 'str') { if (e.args.length) { const v = this.eval(e.args[0]); base.buf = v instanceof Str ? v.s : String(v); base.pos = 0; return UNINIT; } return new Str(base.buf); }
        if (f.name === 'clear') { base.bad = false; return UNINIT; }
        if (f.name === 'fail') return base.bad;
        if (f.name === 'good') return !base.bad && base.pos < base.buf.length;
        if (f.name === 'eof') return base.pos >= base.buf.length;
        this.err(`std::stringstream has no member '${f.name}' here (only <<, >>, str(), clear(), fail(), good(), eof() and getline)`, e.line);
      }
    }
    if (f.k === 'mem') {
      const obj = this.memBase(f);
      if (obj.kind === 'adt') return this.adtCall(obj, f.name, e);
      if (obj.kind === 'exc') { if (f.name === 'what') return new Str(obj.msg); this.err('this exception class has no such member function', e.line); }
      if (obj.kind === 'obj') {
        if (f.name === 'what' && obj.excMsg !== undefined && !this.findMethod(obj.cls, 'what', 0, e.line, true)) return new Str(obj.excMsg);
        const m = this.findMethod(obj.cls, f.name, e.args.length, e.line);
        return this.invoke(m, obj, this.prepArgs(m, e.args, e.line, obj), e.line);
      }
      this.err(`cannot call a member function on '${exprStr(f.e)}'`, e.line);
    }
    {   // a temporary function object: Functor()(a, b)
      const o = this.eval(f);
      if (o instanceof Rec && o.kind === 'obj') {
        const c = this.classes.get(o.cls);
        if (c && c.methods.has('operator()')) { const m = this.findMethod(o.cls, 'operator()', e.args.length, e.line); return this.invoke(m, o, this.prepArgs(m, e.args, e.line, o), e.line); }
        if (o.builtinFunctor) { const a = this.eval(e.args[0]), b = this.eval(e.args[1]); return this.cmpVals(a, b, o.builtinFunctor === 'less' ? '<' : '>', e.line, e); }
      }
    }
    this.err(`unsupported call: ${exprStr(e)}`, e.line);
  }
  strMethod(sv, name, e, f) {
    const args = e.args.map(a => this.eval(a));
    const S = x => x instanceof Str ? x.s : typeof x === 'string' ? x : this.str(x);
    const put = s => { this.evalLV(f.e).set(new Str(s), e.line); return UNINIT; };   // strings are values: a change writes a new one
    const num = k => this.toNum(args[k], e.line);
    switch (name) {
      case 'push_back': return put(sv.s + S(args[0]));
      case 'append': return put(sv.s + S(args[0]));
      case 'pop_back': if (!sv.s.length) this.err('string::pop_back() on an EMPTY string — undefined behaviour', e.line, 'segfault'); return put(sv.s.slice(0, -1));
      case 'clear': return put('');
      case 'front': case 'back': if (!sv.s.length) this.err(`string::${name}() on an EMPTY string — undefined behaviour`, e.line, 'segfault'); return name === 'front' ? sv.s[0] : sv.s[sv.s.length - 1];
      case 'insert': { const p = num(0); if (p < 0 || p > sv.s.length) this.err(`std::out_of_range: string::insert(${p})`, e.line); return put(sv.s.slice(0, p) + S(args[1]) + sv.s.slice(p)); }
      case 'erase': { if (args[0] instanceof StlIt) this.err('string::erase(iterator) is not supported here — use erase(pos, count)', e.line, 'compile'); const p = args.length ? num(0) : 0; if (p < 0 || p > sv.s.length) this.err(`std::out_of_range: string::erase(${p})`, e.line); const n = args.length > 1 ? num(1) : sv.s.length; return put(sv.s.slice(0, p) + sv.s.slice(p + n)); }
      case 'replace': { const p = num(0), n = num(1); if (p < 0 || p > sv.s.length) this.err(`std::out_of_range: string::replace(${p})`, e.line); return put(sv.s.slice(0, p) + S(args[2]) + sv.s.slice(p + n)); }
      case 'resize': { const n = num(0), c = args.length > 1 ? S(args[1]) : '\0'; return put(n <= sv.s.length ? sv.s.slice(0, n) : sv.s + c.repeat(n - sv.s.length)); }
      case 'rfind': { const r = sv.s.lastIndexOf(S(args[0]), args.length > 1 ? num(1) : Infinity); return r < 0 ? -1 : r; }
      case 'length': case 'size': return sv.s.length;
      case 'empty': return sv.s.length === 0;
      case 'c_str': case 'data': return new Ptr(this.makeCStr(sv.s, true), 0);
      case 'at': { const i = this.toNum(args[0], e.line); if (i < 0 || i >= sv.s.length) this.err(`std::out_of_range: string::at(${i})`, e.line); return sv.s[i]; }
      case 'compare': {   // compare(str) or compare(pos, len, str)
        const other = args.length === 3 ? args[2] : args[0];
        const mine = args.length === 3 ? sv.s.substr(this.toNum(args[0], e.line), this.toNum(args[1], e.line)) : sv.s;
        const o = other instanceof Str ? other.s : this.str(other);
        return mine < o ? -1 : mine > o ? 1 : 0;
      }
      case 'substr': { const p = this.toNum(args[0], e.line); const n = args.length > 1 ? this.toNum(args[1], e.line) : undefined; return new Str(n === undefined ? sv.s.substr(p) : sv.s.substr(p, n)); }
      case 'find': { const t = args[0] instanceof Str ? args[0].s : String(args[0]); const r = sv.s.indexOf(t, args.length > 1 ? this.toNum(args[1], e.line) : 0); return r < 0 ? -1 : r; }
    }
    this.err(`std::string has no member '${name}' here (supported: size, length, empty, at, front, back, substr, find, rfind, compare, c_str, push_back, pop_back, append, insert, erase, replace, resize, clear)`, e.line);
  }
  builtin(name, e) {
    const args = () => e.args.map(a => this.eval(a));
    switch (name) {
      case 'setprecision': { const [a] = args(); return { found: true, v: { manip: 'prec', n: this.toNum(a, e.line) } }; }
      case 'max': { const [a, b] = args(); return { found: true, v: this.cmpVals(a, b, '<', e.line, e) ? b : a }; }
      case 'min': { const [a, b] = args(); return { found: true, v: this.cmpVals(b, a, '<', e.line, e) ? b : a }; }
      case 'to_string': { const [a] = args(); return { found: true, v: new Str(this.str(a)) }; }
      case 'stoi': case 'stol': case 'stoll': case 'stod': case 'stof': {
        const [a] = args(); const s = a instanceof Str ? a.s : String(a);
        const m = name === 'stod' || name === 'stof' ? /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s) : /^\s*[+-]?\d+/.exec(s);
        if (!m) this.err(`terminate called after throwing an instance of 'std::invalid_argument' — what(): ${name}("${s}")`, e.line);
        return { found: true, v: name === 'stod' || name === 'stof' ? parseFloat(m[0]) : parseInt(m[0], 10) };
      }
      case 'getline': {
        const ss = this.eval(e.args[0]); if (!(ss instanceof SStream)) this.err('getline: only a stringstream can be read here (there is no keyboard / file input)', e.line);
        const lv = this.evalLV(e.args[1]), dv = e.args[2] ? this.eval(e.args[2]) : '\n', d = typeof dv === 'string' ? dv : String(dv);
        if (ss.bad || ss.pos >= ss.buf.length) { ss.bad = true; return { found: true, v: ss }; }
        let k = ss.buf.indexOf(d, ss.pos); if (k < 0) k = ss.buf.length;
        lv.set(new Str(ss.buf.slice(ss.pos, k)), e.line); ss.pos = Math.min(ss.buf.length, k + 1);
        return { found: true, v: ss };
      }
      case 'abs': { const [a] = args(); return { found: true, v: Math.abs(this.toNum(a, e.line)) }; }
      case 'srand': { const [a] = args(); this.randSeed = (this.toNum(a, e.line) >>> 0) || 1; return { found: true, v: UNINIT }; }
      case 'rand': { args(); let x = (this.randSeed === undefined ? 1 : this.randSeed); x = (Math.imul(x, 1103515245) + 12345) >>> 0; this.randSeed = x; return { found: true, v: (x >>> 1) & 0x7fffffff }; }
      case 'time': { args(); return { found: true, v: Math.floor(Date.now() / 1000) }; }
      case 'log2': case 'floor': case 'ceil': case 'sqrt': case 'log': case 'log10': { const [a] = args(); const x = this.toNum(a, e.line); return { found: true, v: Math[name](x) }; }
      case 'pow': { const [a, b] = args(); return { found: true, v: Math.pow(this.toNum(a, e.line), this.toNum(b, e.line)) }; }
      case 'sort': case 'stable_sort': case 'reverse': case 'fill': {   // std::sort / reverse / fill over [first, last) of one container or C array
        const R = this.algRange(this.eval(e.args[0]), this.eval(e.args[1]));
        if (!R) break;
        if (R.rec.assoc) this.err(`std::${name} cannot reorder a std::${R.rec.adt} — it keeps its own order`, e.line, 'compile');
        const L = R.L, part = L.slice(R.lo, R.hi);
        if (R.rev) part.reverse();
        if (name === 'reverse') part.reverse();
        else if (name === 'fill') { const v = this.eval(e.args[2]); for (let k = 0; k < part.length; k++) part[k] = v instanceof Rec ? Object.assign(this.copyObj(v), { owner: R.rec }) : v; }
        else {
          let cmp = (x, y) => this.cmpVals(x, y, '<', e.line, e) ? -1 : this.cmpVals(y, x, '<', e.line, e) ? 1 : 0;
          if (e.args[2]) { const less = this.callableOf(e.args[2]); cmp = (x, y) => this.toBool(less(x, y), e.line) ? -1 : this.toBool(less(y, x), e.line) ? 1 : 0; }
          part.sort(cmp);
        }
        if (R.rev) part.reverse();
        L.splice(R.lo, part.length, ...part);
        return { found: true, v: UNINIT };
      }
      case 'remove': case 'remove_if': {   // keeps the other elements in order at the front, returns the new logical end
        if (e.args.length !== 3) break;
        const R = this.algRange(this.eval(e.args[0]), this.eval(e.args[1]));
        if (!R || R.rev) break;
        if (R.rec.assoc) this.err(`std::${name} cannot be used on a std::${R.rec.adt} — use its erase()`, e.line, 'compile');
        const L = R.L, keep = [];
        const hit = name === 'remove' ? (() => { const v = this.eval(e.args[2]); return x => this.cmpVals(x, v, '==', e.line, e); })() : (() => { const f = this.callableOf(e.args[2]); return x => this.toBool(f(x), e.line); })();
        for (let k = R.lo; k < R.hi; k++) { this.tick(e.line); if (!hit(L[k])) keep.push(L[k]); }
        for (let k = 0; k < keep.length; k++) L[R.lo + k] = keep[k];
        return { found: true, v: R.it(R.lo + keep.length) };
      }
      case 'find': case 'find_if': case 'count': case 'count_if': case 'min_element': case 'max_element': case 'accumulate': case 'for_each': case 'any_of': case 'all_of': case 'none_of': {
        if (e.args.length < 2) break;
        const R = this.algRange(this.eval(e.args[0]), this.eval(e.args[1]));
        if (!R) break;
        const L = R.L, ks = [];
        if (R.rev) for (let k = R.hi - 1; k >= R.lo; k--) ks.push(k); else for (let k = R.lo; k < R.hi; k++) ks.push(k);
        const endIt = R.rev ? R.it(R.lo - 1) : R.it(R.hi);
        const third = () => { if (!e.args[2]) this.err(`std::${name} needs a third argument`, e.line, 'compile'); return e.args[2]; };
        if (name === 'find' || name === 'count') { const v = this.eval(third()); let c = 0; for (const k of ks) { this.tick(e.line); if (this.cmpVals(L[k], v, '==', e.line, e)) { if (name === 'find') return { found: true, v: R.it(k) }; c++; } } return { found: true, v: name === 'find' ? endIt : c }; }
        if (name === 'min_element' || name === 'max_element') {
          if (!ks.length) return { found: true, v: endIt };
          const less = e.args[2] ? this.callableOf(e.args[2]) : (x, y) => this.cmpVals(x, y, '<', e.line, e);
          let best = ks[0]; for (const k of ks.slice(1)) { this.tick(e.line); if (name === 'min_element' ? this.toBool(less(L[k], L[best]), e.line) : this.toBool(less(L[best], L[k]), e.line)) best = k; }
          return { found: true, v: R.it(best) };
        }
        if (name === 'accumulate') { let acc = this.eval(third()); const op = e.args[3] ? this.callableOf(e.args[3]) : null; for (const k of ks) { this.tick(e.line); acc = op ? op(acc, L[k]) : this.arith('+', acc, L[k], e.line, { l: e.args[2], r: e.args[2], k: 'bin', op: '+' }); } return { found: true, v: acc }; }
        const f = this.callableOf(third()); let c = 0;
        for (const k of ks) { this.tick(e.line); const r = f(L[k]); if (name === 'for_each') continue; if (this.toBool(r, e.line)) { if (name === 'find_if') return { found: true, v: R.it(k) }; if (name === 'any_of') return { found: true, v: true }; if (name === 'none_of') return { found: true, v: false }; c++; } else if (name === 'all_of') return { found: true, v: false }; }
        return { found: true, v: name === 'find_if' ? endIt : name === 'count_if' ? c : name === 'any_of' ? false : name === 'for_each' ? UNINIT : true };
      }
      case 'next': case 'prev': { const it = this.eval(e.args[0]); if (!(it instanceof StlIt)) break; const d = (e.args[1] ? this.toNum(this.eval(e.args[1]), e.line) : 1) * (name === 'next' ? 1 : -1) * (it.rev ? -1 : 1); return { found: true, v: new StlIt(it.rec, it.i + d, it.rev) }; }
      case 'distance': { const [a, b] = [this.eval(e.args[0]), this.eval(e.args[1])]; if (a instanceof Ptr && b instanceof Ptr) return { found: true, v: b.off - a.off }; if (!(a instanceof StlIt) || !(b instanceof StlIt)) break; return { found: true, v: (b.i - a.i) * (a.rev ? -1 : 1) }; }
      case 'swap': {
        const la = this.evalLV(e.args[0]), lb = this.evalLV(e.args[1]);
        const t = la.get(); la.set(lb.get(), e.line); lb.set(t, e.line); return { found: true, v: UNINIT };
      }
      case 'strlen': { const [p] = args(); if (!(p instanceof Ptr)) this.err('strlen expects a char pointer', e.line); let n = 0; while (p.rec.cells[p.off + n] !== '\0') n++; return { found: true, v: n }; }
      case 'isdigit': { const [c] = args(); const k = this.toNum(c, e.line); return { found: true, v: k >= 48 && k <= 57 }; }
      case 'exit': this.err('exit() was called', e.line);
      case 'free': case 'malloc': this.err(`do not use ${name}() — use new/delete in C++`, e.line, 'compile');
    }
    return { found: false };
  }
  stlDefault(t, owner) { if (this.isClassType(t)) return Object.assign(this.construct(t, [], { line: 0 }), { owner }); return this.defaultValue(t, true); }
  // ---- std::map / set / unordered_map / unordered_set: items kept in iteration order (map/set sorted by key) ----
  assocKeyOf(rec, x) { return rec.isMap ? x.fields.first : x; }
  assocCk(k) { const t = typeof k; if (t === 'number' || t === 'bigint') return 'n' + k; if (t === 'boolean') return 'n' + (k ? 1 : 0); if (t === 'string') return 'n' + k.charCodeAt(0); if (k instanceof Str) return 's' + k.s; return null; }
  assocLess(rec, a, b, line) { return rec.greater ? this.cmpVals(b, a, '<', line, null) : this.cmpVals(a, b, '<', line, null); }
  assocKey(rec, v, line) { if (v === UNINIT) this.err('using an uninitialized value as a key', line); return v instanceof Rec ? v : this.coerce(rec.keyT, v, 'key', line); }
  assocFind(rec, key, line) {   // → { i, found }   (i = where it is, or where it would go)
    const L = rec.items;
    if (rec.sorted) {
      let lo = 0, hi = L.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (this.assocLess(rec, this.assocKeyOf(rec, L[mid]), key, line)) lo = mid + 1; else hi = mid; }
      return { i: lo, found: lo < L.length && !this.assocLess(rec, key, this.assocKeyOf(rec, L[lo]), line) };
    }
    const ck = this.assocCk(key);
    if (ck === null) { for (let k = 0; k < L.length; k++) if (this.cmpVals(this.assocKeyOf(rec, L[k]), key, '==', line, null)) return { i: k, found: true }; return { i: L.length, found: false }; }
    if (!rec.hidx || rec.hidxN !== L.length) { rec.hidx = new Map(); L.forEach((x, k) => rec.hidx.set(this.assocCk(this.assocKeyOf(rec, x)), k)); rec.hidxN = L.length; }
    const k = rec.hidx.get(ck);
    if (k !== undefined && k < L.length && this.assocCk(this.assocKeyOf(rec, L[k])) === ck) return { i: k, found: true };
    if (k !== undefined) { rec.hidx = null; return this.assocFind(rec, key, line); }
    return { i: L.length, found: false };
  }
  assocInsert(rec, item, line) {   // → { i, inserted }
    const f = this.assocFind(rec, this.assocKeyOf(rec, item), line);
    if (f.found) return { i: f.i, inserted: false };
    if (item instanceof Rec) item.owner = rec;
    if (rec.sorted) { rec.items.splice(f.i, 0, item); return { i: f.i, inserted: true }; }
    rec.items.push(item); const i = rec.items.length - 1;
    if (rec.hidx && rec.hidxN === i) { rec.hidx.set(this.assocCk(this.assocKeyOf(rec, item)), i); rec.hidxN++; }
    return { i, inserted: true };
  }
  assocErase(rec, i) { rec.items.splice(i, 1); rec.hidx = null; }
  assocVal(t, v, owner, line) { return v instanceof Rec && v.kind !== 'exc' ? Object.assign(this.copyObj(v), { owner }) : this.coerce(t, v, 'element', line); }
  assocPair(rec, key, val, line) {
    const p = this.construct(rec.elemT, [], { line, noCount: true });
    p.fields.first = this.assocVal(rec.keyT, key, p, line);
    p.fields.second = val === undefined ? this.stlDefault(rec.valT, p) : this.assocVal(rec.valT, val, p, line);
    p.owner = rec; return p;
  }
  assocItem(rec, v, line) {   // what insert(x) stores
    if (rec.isMap) {
      if (v instanceof BraceVal) { if (v.items.length !== 2) this.err(`a std::${rec.adt} element is {key, value}`, line, 'compile'); return this.assocPair(rec, v.items[0], v.items[1], line); }
      if (v instanceof Rec && v.kind === 'obj' && 'first' in v.fields && 'second' in v.fields) return this.assocPair(rec, v.fields.first, v.fields.second, line);
      this.err(`std::${rec.adt}::insert needs a pair {key, value}`, line, 'compile');
    }
    return this.assocVal(rec.keyT, v, rec, line);
  }
  assocCall(rec, name, e) {
    const A = rec.adt, n = e.args.length, line = e.line, L = rec.items;
    const need = k => { if (n !== k) this.err(`std::${A}::${name} takes ${k} argument(s)`, line, 'compile'); };
    const key = k => this.assocKey(rec, this.eval(e.args[k]), line);
    const itPair = (i, ins) => { const p = this.construct({ base: 'pair', args: [{ base: 'stlit', args: [{ base: A, ptr: 0 }], ptr: 0 }, { base: 'bool', ptr: 0 }], ptr: 0 }, [], { line, noCount: true }); p.fields.first = new StlIt(rec, i); p.fields.second = ins; p.temp = true; return p; };
    const lbl = rec.label || ('#' + rec.id);
    switch (name) {
      case 'size': need(0); return L.length;
      case 'empty': need(0); return L.length === 0;
      case 'clear': need(0); L.length = 0; rec.hidx = null; return UNINIT;
      case 'begin': need(0); return new StlIt(rec, 0);
      case 'end': need(0); return new StlIt(rec, L.length);
      case 'rbegin': need(0); return new StlIt(rec, L.length - 1, true);
      case 'rend': need(0); return new StlIt(rec, -1, true);
      case 'find': { need(1); const f = this.assocFind(rec, key(0), line); return new StlIt(rec, f.found ? f.i : L.length); }
      case 'count': case 'contains': { need(1); const f = this.assocFind(rec, key(0), line); return name === 'count' ? (f.found ? 1 : 0) : f.found; }
      case 'at': { if (!rec.isMap) break; need(1); const k = key(0), f = this.assocFind(rec, k, line); if (!f.found) this.err(`terminate called after throwing an instance of 'std::out_of_range' — what(): ${A}::at — the key ${this.showVal(k)} is not in the map (at() never inserts; [] would)`, line); return L[f.i].fields.second; }
      case 'insert': case 'emplace': case 'emplace_hint': {
        if (n < 1 || n > 2) this.err(`std::${A}::${name} takes 1 or 2 arguments here`, line, 'compile');
        let item;
        if (name === 'emplace' && rec.isMap && n === 2) item = this.assocPair(rec, key(0), this.eval(e.args[1]), line);
        else item = this.assocItem(rec, this.eval(e.args[n - 1]), line);
        const r = this.assocInsert(rec, item, line);
        if (r.inserted) this.addEv(`${lbl}.${name}(${rec.isMap ? this.showVal(item.fields.first) + ' → ' + this.showVal(item.fields.second) : this.showVal(item)})`);
        return n === 2 && name !== 'emplace' || name === 'emplace_hint' ? new StlIt(rec, r.i) : itPair(r.i, r.inserted);
      }
      case 'erase': {
        need(1); const v = this.eval(e.args[0]);
        if (v instanceof StlIt) { if (v.rec !== rec) this.err('erase: the iterator does not belong to this container', line); if (v.i < 0 || v.i >= L.length) this.err('erase(end()) — there is no element there', line, 'segfault'); this.assocErase(rec, v.i); return new StlIt(rec, v.i); }
        const f = this.assocFind(rec, this.assocKey(rec, v, line), line); if (!f.found) return 0; this.assocErase(rec, f.i); return 1;
      }
      case 'lower_bound': case 'upper_bound': { if (!rec.sorted) break; need(1); const f = this.assocFind(rec, key(0), line); return new StlIt(rec, f.i + (name === 'upper_bound' && f.found ? 1 : 0)); }
    }
    this.err(`std::${A} has no member '${name}' here (supported: ${rec.isMap ? '[], at, ' : ''}insert, emplace, find, count, contains, erase, size, empty, clear, begin, end, rbegin, rend${rec.sorted ? ', lower_bound, upper_bound' : ''})`, line, 'compile');
  }
  stlCall(rec, name, e) {
    if (rec.assoc) return this.assocCall(rec, name, e);
    const A = rec.adt, n = e.args.length, line = e.line, L = rec.items, lbl = rec.label || ('#' + rec.id);
    const need = k => { if (n !== k) this.err(`std::${A}::${name} takes ${k} argument(s)`, line, 'compile'); };
    const val = () => { const v = this.eval(e.args[n - 1]); if (v === UNINIT) this.err(`${name} of an uninitialized value: ${exprStr(e.args[n - 1])}`, line); return v instanceof Rec ? Object.assign(this.copyObj(v), { owner: rec }) : this.coerce(rec.elemT, v, 'element', line); };
    const nonEmpty = op => { if (!L.length) this.err(`std::${A}::${op}() on an EMPTY ${A} — undefined behaviour (usually a crash)`, line, 'segfault'); };
    const itArg = k => { const v = this.eval(e.args[k]); if (!(v instanceof StlIt) || v.rec !== rec) this.err(`${name}: the iterator does not belong to this ${A}`, line); if (v.i < 0 || v.i > L.length) this.err(`${name}: invalid iterator`, line, 'segfault'); return v; };
    if (A === 'queue' || A === 'stack') {   // container adaptors: only their own small interface
      switch (name) {
        case 'push': { need(1); const v = val(); L.push(v); this.addEv(`${lbl}.push(${this.showVal(v)})`); return UNINIT; }
        case 'pop': need(0); nonEmpty(name); if (A === 'queue') L.shift(); else L.pop(); return UNINIT;
        case 'front': if (A !== 'queue') break; need(0); nonEmpty(name); return L[0];
        case 'back': if (A !== 'queue') break; need(0); nonEmpty(name); return L[L.length - 1];
        case 'top': if (A !== 'stack') break; need(0); nonEmpty(name); return L[L.length - 1];
        case 'size': need(0); return L.length;
        case 'empty': need(0); return L.length === 0;
      }
      this.err(`'class std::${A}' has no member named '${name}' (std::${A} has: push, pop, ${A === 'queue' ? 'front, back' : 'top'}, size, empty)`, line, 'compile');
    }
    switch (name) {
      case 'push_back': { need(1); const v = val(); L.push(v); this.addEv(`${lbl}.push_back(${this.showVal(v)})`); return UNINIT; }
      case 'emplace_back': { if (n === 1) { const v = val(); L.push(v); return UNINIT; } const v = this.construct(rec.elemT, e.args.map(a => ({ v: this.eval(a) })), { line }); v.owner = rec; L.push(v); return UNINIT; }
      case 'push_front': { if (A === 'vector') break; need(1); const v = val(); L.unshift(v); this.addEv(`${lbl}.push_front(${this.showVal(v)})`); return UNINIT; }
      case 'pop_back': need(0); nonEmpty(name); L.pop(); return UNINIT;
      case 'pop_front': if (A === 'vector') break; need(0); nonEmpty(name); L.shift(); return UNINIT;
      case 'front': need(0); nonEmpty(name); return L[0];
      case 'back': need(0); nonEmpty(name); return L[L.length - 1];
      case 'size': need(0); return L.length;
      case 'empty': need(0); return L.length === 0;
      case 'clear': need(0); L.length = 0; return UNINIT;
      case 'resize': case 'assign': {
        if (A !== 'vector' && name === 'resize') break;
        if (n !== 1 && n !== 2) this.err(`std::${A}::${name} takes 1 or 2 arguments`, line, 'compile');
        const k = this.toNum(this.eval(e.args[0]), line);
        if (k < 0 || k > 5000000) this.err(`${name}(${k}): that size is not possible`, line);
        const fillV = n === 2 ? val() : null;
        const mk = () => fillV === null ? this.stlDefault(rec.elemT, rec) : (fillV instanceof Rec ? Object.assign(this.copyObj(fillV), { owner: rec }) : fillV);
        if (name === 'assign') L.length = 0;
        if (L.length > k) L.length = k; else while (L.length < k) L.push(mk());
        return UNINIT;
      }
      case 'begin': need(0); return new StlIt(rec, 0);
      case 'end': need(0); return new StlIt(rec, L.length);
      case 'rbegin': need(0); return new StlIt(rec, L.length - 1, true);
      case 'rend': need(0); return new StlIt(rec, -1, true);
      case 'at': { if (A !== 'vector') break; need(1); const i = this.toNum(this.eval(e.args[0]), line); if (i < 0 || i >= L.length) this.err(`std::out_of_range: vector::at(${i}) with size ${L.length}`, line); return L[i]; }
      case 'insert': { need(2); const it = itArg(0); L.splice(it.i, 0, val()); return new StlIt(rec, it.i); }
      case 'erase': {
        if (n === 2) { const a = itArg(0), b = itArg(1); if (b.i < a.i) this.err('erase(first, last): first is after last', line, 'segfault'); L.splice(a.i, b.i - a.i); return new StlIt(rec, a.i); }
        need(1); const it = itArg(0); if (it.i >= L.length) this.err('erase(end()) — there is no element there', line, 'segfault'); L.splice(it.i, 1); return new StlIt(rec, it.i);
      }
      case 'reverse': if (A === 'vector') break; need(0); L.reverse(); return UNINIT;
      case 'remove': { if (A === 'vector') break; need(1); const v = this.eval(e.args[0]); for (let k = L.length - 1; k >= 0; k--) { this.tick(line); if (this.cmpVals(L[k], v, '==', line, e)) L.splice(k, 1); } return UNINIT; }
    }
    this.err(`std::${A} has no member '${name}' here (supported: push_back, ${A === 'list' ? 'push_front, pop_front, remove, reverse, ' : 'at, [], resize, '}pop_back, front, back, size, empty, clear, begin, end, insert, erase)`, line, 'compile');
  }
  itElem(it, line, what) {
    if (it.i < 0 || it.i >= it.rec.items.length) this.err(`dereferencing an iterator that points past the end (${what || 'it'} == ${it.rev ? 'rend' : 'end'}())`, line, 'segfault');
    const I = this, rec = it.rec, i = it.i;
    if (rec.assoc && !rec.isMap) return { get() { return rec.items[i]; }, set(v, l) { I.err(`assignment of read-only element of a std::${rec.adt} — erase it and insert the new value`, l, 'compile'); }, type: rec.elemT };
    return { get() { return rec.items[i]; }, set(v, l) { rec.items[i] = v instanceof Rec ? Object.assign(I.copyObj(v), { owner: rec }) : I.coerce(rec.elemT, v, 'element', l); }, type: rec.elemT };
  }
  adtCall(rec, name, e) {
    if (rec.stl) return this.stlCall(rec, name, e);
    const A = rec.adt; const n = e.args.length;
    const line = e.line;
    const ui = A === 'Stack' ? 'isEmpty(), push(x), pop(), peek()' : 'isEmpty(), enqueue(x), dequeue(), peek()';
    const empty = (op) => { this.snap(line, `throw ${A}Exception — ${op}() on an EMPTY ${A.toLowerCase()}`); this.noteThrow(); throw new ThrowSig(Object.assign(this.newRec('exc', A + 'Exception'), { msg: `${A}Exception: ${A === 'Stack' ? 'stack' : 'queue'} empty on ${op}` }), line); };
    const needArgs = (k) => { if (n !== k) this.err(`${A}::${name} takes ${k} argument(s)`, line); };
    const lbl = rec.label || ('#' + rec.id);
    switch (A + '.' + name) {
      case 'Stack.isEmpty': case 'Queue.isEmpty': needArgs(0); return rec.items.length === 0;
      case 'Stack.push': { needArgs(1); const v = this.eval(e.args[0]); if (v === UNINIT) this.err(`push of an uninitialized value: ${exprStr(e.args[0])}`, line); rec.items.push(v instanceof Rec ? Object.assign(this.copyObj(v), { owner: rec }) : v); this.addEv(`${lbl}.push(${this.showVal(v)})`); return UNINIT; }
      case 'Stack.pop': {
        if (n === 1) { if (!rec.items.length) empty('pop'); const lv = this.evalLV(e.args[0]); lv.set(rec.items.pop(), line); return UNINIT; }
        needArgs(0); if (!rec.items.length) empty('pop'); const v = rec.items.pop(); this.addEv(`${lbl}.pop() → ${this.showVal(v)}`); return v;
      }
      case 'Stack.topAndPop': { needArgs(1); if (!rec.items.length) empty('topAndPop'); const lv = this.evalLV(e.args[0]); const v = rec.items.pop(); lv.set(v, line); this.addEv(`${lbl}.topAndPop → ${this.showVal(v)}`); return UNINIT; }
      case 'Stack.getTop': { needArgs(1); if (!rec.items.length) empty('getTop'); this.evalLV(e.args[0]).set(rec.items[rec.items.length - 1], line); return UNINIT; }
      case 'Stack.peek': case 'Stack.top': {
        if (name === 'top') this.err(`Stack has no member top() — use peek(). Available: ${ui}`, line, 'compile');
        needArgs(0); if (!rec.items.length) empty('peek'); return rec.items[rec.items.length - 1];
      }
      case 'Stack.makeEmpty': case 'Queue.makeEmpty': rec.items = []; return UNINIT;
      case 'Queue.enqueue': { needArgs(1); const v = this.eval(e.args[0]); if (v === UNINIT) this.err(`enqueue of an uninitialized value: ${exprStr(e.args[0])}`, line); rec.items.push(v instanceof Rec ? Object.assign(this.copyObj(v), { owner: rec }) : v); this.addEv(`${lbl}.enqueue(${this.showVal(v)})`); return UNINIT; }
      case 'Queue.dequeue': {
        if (n === 1) { if (!rec.items.length) empty('dequeue'); this.evalLV(e.args[0]).set(rec.items.shift(), line); return UNINIT; }
        needArgs(0); if (!rec.items.length) empty('dequeue'); const v = rec.items.shift(); this.addEv(`${lbl}.dequeue() → ${this.showVal(v)}`); return v;
      }
      case 'Queue.peek': case 'Queue.getFront': { if (n === 1) { if (!rec.items.length) empty('getFront'); this.evalLV(e.args[0]).set(rec.items[0], line); return UNINIT; } needArgs(0); if (!rec.items.length) empty('peek'); return rec.items[0]; }
    }
    if (['size', 'length', 'count', 'getSize'].includes(name)) this.err(`${A} has no member ${name}() — in these exercises only ${ui} are available. To count, empty it into a temporary and refill`, line, 'compile');
    this.err(`${A} has no member '${name}()'. Available: ${ui}`, line, 'compile');
  }

  // ---------------- functions ----------------
  callClosure(c, args, line) { this._closure = c; try { return this.invoke(c.fn, c.thisRec, args, line); } finally { this._closure = null; } }
  // a callable passed to an algorithm (sort's comparator, find_if's predicate …): lambda, function name, functor object, less/greater
  callableOf(e) {
    if (e.k === 'id' && !this.lookup(e.name, e.line, true) && this.funcs.has(e.name)) {
      const fns = this.funcs.get(e.name).filter(g => g.body);
      if (fns.length) return (...vals) => this.invoke(fns[0], null, vals.map(v => ({ v })), e.line);
    }
    const f = this.eval(e);
    if (f instanceof Closure) return (...vals) => this.callClosure(f, vals.map(v => ({ v })), e.line);
    if (f instanceof Rec && f.builtinFunctor) return (a, b) => this.cmpVals(a, b, f.builtinFunctor === 'greater' ? '>' : '<', e.line, e);
    if (f instanceof Rec && f.kind === 'obj') { const m = this.findMethod(f.cls, 'operator()', -1, e.line, true) || (this.classes.get(f.cls) && (this.classes.get(f.cls).methods.get('operator()') || [])[0]); if (m) return (...vals) => this.invoke(m, f, vals.map(v => ({ v })), e.line); }
    this.err(`'${exprStr(e)}' cannot be called like a function here`, e.line);
  }
  invoke(fn, thisRec, args, callLine) {
    if (!fn.body) this.err(`'${fn.name}' has no body`, callLine);
    if (this.callStack.length > 300) this.err('Stack overflow: recursion too deep — the base case is missing or never reached', callLine, 'segfault');
    const frame = { fn, scopes: [new Map()], thisRec, file: fn.file, line: fn.line, owned: [] };
    if (this._closure) { frame.scopes = this._closure.scopes.concat([new Map()]); this._closure = null; }
    const fname = fn.cls ? fn.cls + '::' + fn.name : fn.name;
    if (this.callStack.some(f => f.fn === fn)) this.stats.recursed[fname] = true;
    this.stats.calls[fname] = (this.stats.calls[fname] || 0) + 1;
    const muted = !this.userFiles.has(fn.file);
    if (muted) this.mute++;
    frame.cid = ++this.callSeq;
    this.callStack.push(frame);
    let ret = UNINIT, returned = false, refLV = null;
    try {
      fn.params.forEach((p, i) => {
        const pt = this.resolveType(p.type);
        let a = args[i];
        if (!a) {
          if (!p.def) this.err(`too few arguments to '${fn.name}': missing ${p.name}`, callLine);
          a = { v: this.eval(p.def) };
        }
        const name = p.name || ('arg' + i);
        let sl;
        if (pt.ref) {
          const lv = a.lv || (a.v instanceof Rec ? this.objLV(a.v) : (() => { const t = { value: a.v }; return { get: () => t.value, set: (v) => { t.value = v; }, type: pt }; })());
          sl = { name, type: pt, ref: lv };
        } else {
          let v = a.lv ? a.lv.get() : a.v;
          if (this.isClassType(pt)) {
            if (!(v instanceof Rec)) v = this.coerce(pt, v, name, callLine);
            v = v.temp ? (v.temp = false, v) : this.copyObj(v, { label: name });
            v.label = name;
            frame.owned.push(v);
          } else v = this.coerce(pt, v, name, callLine);
          sl = { name, type: pt, value: v, inited: true };
        }
        frame.scopes[frame.scopes.length - 1].set(name, sl);
      });
      if (fn.isCtor && fn.init) {
        const c = this.classes.get(fn.cls);
        for (const ini of fn.init) {
          const fdef = c.fields.find(f => f.name === ini.name);
          if (!fdef && c.base && ini.name === c.base) {   // base-class initializer, e.g. runtime_error(username + " does not exist.")
            if (STD_EXC_NAMES.has(ini.name) && ini.args.length) thisRec.excMsg = this.str(this.eval(ini.args[0]));
            continue;
          }
          if (!fdef) this.err(`class has no field named '${ini.name}'`, fn.line);
          if (this.isClassType(fdef.type)) {
            const old = thisRec.fields[ini.name];
            thisRec.fields[ini.name] = this.construct(fdef.type, ini.args.map(a => this.prepArgFree(a)), { noCount: true, label: ini.name, line: fn.line });
            thisRec.fields[ini.name].owner = thisRec;
            if (old instanceof Rec) old.dead = true;
          } else if (fdef.arr) this.err('array member cannot be initialized in the initializer list', fn.line);
          else thisRec.fields[ini.name] = ini.args.length ? this.coerce(fdef.type, this.eval(ini.args[0]), ini.name, fn.line) : this.defaultValue(fdef.type, true);
        }
      }
      this.snap(fn.line, 'call: ' + fname + '(' + fn.params.map(p => p.name).join(', ') + ')');
      try {
        this.execBlock(fn.body, frame, true);
      } catch (s) {
        if (s instanceof ReturnSig) { ret = s.v; returned = true; refLV = s.lv || null; }
        else throw s;
      }
      if (!returned && !fn.isCtor && !fn.isDtor) {
        const rt = this.resolveType(fn.ret);
        if (fn.name === 'main' && !fn.cls) ret = 0;   // main may end without return: returns 0
        else if (rt.base !== 'void' || rt.ptr) this.err(`control reaches end of non-void function '${fname}' without a return (return type ${typeStr(rt)})`, fn.endLine || fn.line);
      }
      this.retRoot = ret; try { this.snap(fn.endLine || fn.line, 'return from ' + fname + (ret !== UNINIT ? ' → ' + this.showVal(ret) : ''), { retFrom: true, retVal: ret !== UNINIT ? this.sv(ret) : null }); } finally { this.retRoot = undefined; }
    } finally {
      for (const r of frame.owned) if (!r.dead) { try { this.destroy(r); } catch (e) { if (!(e instanceof CppError)) throw e; } }
      this.callStack.pop();
      if (muted) this.mute--;
      this.lastRefLV = refLV;   // a function returning T& (not a class object): the caller may assign through it
    }
    return ret;
  }
  showVal(v) {
    if (v === null) return 'NULL';
    if (v instanceof StlIt) return v.i >= v.rec.items.length ? 'end()' : v.i < 0 ? 'rend()' : 'iterator[' + v.i + ']';
    if (v instanceof Closure) return 'lambda';
    if (v instanceof Ptr) return v.rec.kind === 'arr' ? '[dizi]' : '#' + v.rec.id;
    if (v instanceof Rec) return v.cls + ' object';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (v instanceof Str) return '"' + v.s + '"';
    if (typeof v === 'string') return "'" + v + "'";
    return String(v);
  }

  // ---------------- statements ----------------
  execBlock(b, frame, fnBody) {
    const fr = frame || this.curFrame();
    const scope = new Map();
    if (!fnBody) fr.scopes.push(scope); else fr.scopes.push(scope);
    let failing = null;
    try {
      for (const s of b.body) this.exec(s);
    } catch (x) { failing = x; throw x; } finally {
      // destroy class locals in reverse order — but a crashed program (CppError) does not unwind:
      // running destructors on a broken structure would replace the real error with a later one
      if (!(failing instanceof CppError)) {
        const vals = [...scope.values()].reverse();
        for (const sl of vals) {
          if (!sl.ref && sl.value instanceof Rec && !sl.value.onHeap && !sl.value.dead && sl.owns) {
            try { this.destroy(sl.value); } catch (e) { fr.scopes.pop(); throw e; }
          }
        }
      }
      fr.scopes.pop();
    }
  }
  declare(st, d) {
    if (!d.type || !d.type.starTrap) return this.declare0(st, d);
    // 'ListNode* a, b;' — b is an OBJECT. Explain instead of the raw constructor/assignment error.
    const base = d.type.base, star = '*'.repeat(d.type.starTrap);
    const why = `In C++ the * belongs to each name: '${base}${star} a, ${d.name};' makes '${d.name}' a ${base} OBJECT, not a pointer. Write '${base} ${star}a, ${star}${d.name};' (a * before every name) or use separate lines.`;
    try { this.declare0(st, d); }
    catch (e) { if (e instanceof CppError && /no matching function|constructor/.test(e.message)) this.err(why, st.line, 'compile'); throw e; }
    const fr = this.curFrame(); const sl = fr.scopes[fr.scopes.length - 1].get(d.name);
    if (sl && sl.value instanceof Rec) sl.value.starTrap = why;
  }
  declare0(st, d) {
    const fr = this.curFrame();
    const scope = fr.scopes[fr.scopes.length - 1];
    if (scope.has(d.name)) this.err(`redeclaration of '${d.name}'`, st.line, 'compile');
    let t = this.resolveType(d.type);
    const sl = { name: d.name, type: t };
    if (t.base === 'auto' && !t.ref && !t.ptr && !d.arr) {
      const init = d.init || (d.brace && d.brace[0]) || (d.ctorArgs && d.ctorArgs[0]);
      if (!init) this.err(`declaration of 'auto ${d.name}' has no initializer`, st.line, 'compile');
      const v = this.eval(init);
      let it;
      if (v instanceof Ptr) it = { base: (v.rec && v.rec.cls) || 'void', ptr: 1 };
      else if (v === null) it = { base: 'void', ptr: 1 };
      else if (v instanceof Rec && v.kind === 'obj') {
        let r; if (v.temp) { r = v; r.temp = false; } else r = this.copyObj(v, { label: d.name });
        r.label = d.name; sl.type = { base: v.cls, ptr: 0 }; sl.value = r; sl.owns = true; scope.set(d.name, sl); return;
      }
      else if (v instanceof Str) it = { base: 'string', ptr: 0 };
      else if (v instanceof StlIt) it = { base: 'stlit', ptr: 0 };
      else if (typeof v === 'boolean') it = { base: 'bool', ptr: 0 };
      else if (typeof v === 'string') it = { base: 'char', ptr: 0 };
      else if (typeof v === 'number' || typeof v === 'bigint') {
        const K = this.ikOf(init);
        if (K === 'dbl' || (typeof v === 'number' && !Number.isInteger(v)) || init.dbl) it = { base: 'double', ptr: 0 };
        else { it = { base: 'int', ptr: 0 }; const k2 = K || (typeof v === 'bigint' || v > 2147483647 || v < -2147483648 ? 'i64' : 'i32'); if (k2 !== 'i32') it.ik = k2; }
      }
      else it = { base: 'auto', ptr: 0 };
      sl.type = it; sl.value = this.coerce(it, v, d.name, st.line); sl.inited = true; scope.set(d.name, sl); return;
    }
    if (d.arr) {
      const dimE = d.arr[0];
      let n = dimE ? this.toNum(this.eval(dimE), st.line) : (d.brace ? d.brace.length : 0);
      const r = this.newRec('arr', t.ptr ? 'ptr' : t.base); r.label = d.name; r.elemT = t;
      r.cells = new Array(n).fill(UNINIT);
      if (d.brace) { d.brace.forEach((x, i) => { r.cells[i] = this.coerce(t, this.eval(x), d.name, st.line); }); for (let i = d.brace.length; i < n; i++) r.cells[i] = this.defaultValue(t, true); }
      if (d.init && d.init.k === 'str') { const s = d.init.v; r.cells = [...s, '\0']; r.cstr = true; }
      sl.value = r; sl.arr = true; sl.owns = true; sl.type = Object.assign({}, t, { arrOf: true });
      scope.set(d.name, sl);
      return;
    }
    if (t.ref) {
      if (!d.init) this.err(`reference '${d.name}' declared but not initialized`, st.line, 'compile');
      sl.ref = this.evalLV(d.init, t.cnst);
      scope.set(d.name, sl);
      return;
    }
    if (this.isClassType(t)) {
      let r;
      if (d.init) {
        const v = this.eval(d.init);
        if (!(v instanceof Rec)) this.coerce(t, v, d.name, st.line);
        if (v.temp) { r = v; r.temp = false; }
        else r = this.copyObj(v, { label: d.name });
        if (ADT_TYPES.has(t.base) && !this.classes.has(t.base) && this.inUser()) this.stats.adt[t.base] = (this.stats.adt[t.base] || 0) + 1;
      } else if (d.ctorArgs) r = this.construct(t, d.ctorArgs.map(a => this.prepArgFree(a)), { label: d.name, line: st.line });
      else if (d.brace) r = this.construct(t, [], { label: d.name, line: st.line, brace: d.brace.map(a => ({ v: this.eval(a) })) });
      else r = this.construct(t, [], { label: d.name, line: st.line });
      r.label = d.name;
      sl.value = r; sl.owns = true;
      scope.set(d.name, sl);
      return;
    }
    if (/^(o|i)?stringstream$/.test(t.base) && !t.ptr && !t.ref && (d.ctorArgs || d.brace)) {
      const a = (d.ctorArgs || d.brace)[0], v = a ? this.eval(a) : '';
      sl.value = new SStream(v instanceof Str ? v.s : a ? String(v) : '');
    } else if (d.init) {
      const v = this.eval(d.init);
      sl.value = this.coerce(t, v, d.name, st.line);
    } else if (d.ctorArgs) {
      sl.value = d.ctorArgs.length ? this.coerce(t, this.eval(d.ctorArgs[0]), d.name, st.line) : this.defaultValue(t, true);
    } else if (d.brace) {
      sl.value = d.brace.length ? this.coerce(t, this.eval(d.brace[0]), d.name, st.line) : this.defaultValue(t, true);
    } else sl.value = (t.base === 'string' && !t.ptr) ? new Str('') : (/^(o|i)?stringstream$/.test(t.base) && !t.ptr) ? new SStream() : UNINIT;
    sl.inited = true;
    scope.set(d.name, sl);
  }
  exec(s) {
    this.tick(s.line);
    { const fr = this.curFrame(); if (fr) fr.cur = s.line; }
    switch (s.k) {
      case 'block': return this.execBlock(s);
      case 'empty': return;
      case 'decl': for (const d of s.decls) this.declare(s, d); this.snap(s.line); return;
      case 'expr': this.eval(s.e); this.snap(s.line); return;
      case 'if': {
        const c = this.toBool(this.eval(s.c), s.line, exprStr(s.c));
        this.snap(s.line, `if (${exprStr(s.c)}) → ${c ? 'true' : 'false'}`);
        if (c) this.execSub(s.t); else if (s.f) this.execSub(s.f);
        return;
      }
      case 'while': {
        for (;;) {
          this.tick(s.line);
          const c = this.toBool(this.eval(s.c), s.line, exprStr(s.c));
          this.snap(s.line, `while (${exprStr(s.c)}) → ${c ? 'true: enter loop' : 'false: exit loop'}`);
          if (!c) break;
          this.stats.loops++;
          try { this.execSub(s.body); } catch (x) { if (x instanceof BreakSig) break; if (x instanceof ContinueSig) continue; throw x; }
        }
        return;
      }
      case 'do': {
        for (;;) {
          this.stats.loops++;
          try { this.execSub(s.body); } catch (x) { if (x instanceof BreakSig) break; if (!(x instanceof ContinueSig)) throw x; }
          this.tick(s.cline);
          const c = this.toBool(this.eval(s.c), s.cline, exprStr(s.c));
          this.snap(s.cline, `do-while (${exprStr(s.c)}) → ${c}`);
          if (!c) break;
        }
        return;
      }
      case 'for': {
        const fr = this.curFrame();
        fr.scopes.push(new Map());
        try {
          if (s.init) { if (s.init.k === 'decl') { for (const d of s.init.decls) this.declare(s.init, d); } else this.eval(s.init.e); }
          for (;;) {
            this.tick(s.line);
            const c = s.c ? this.toBool(this.eval(s.c), s.line, exprStr(s.c)) : true;
            this.snap(s.line, s.c ? `for (${exprStr(s.c)}) → ${c ? 'true' : 'false: exit loop'}` : 'for');
            if (!c) break;
            this.stats.loops++;
            try { this.execSub(s.body); } catch (x) { if (x instanceof BreakSig) break; if (!(x instanceof ContinueSig)) throw x; }
            if (s.inc) this.eval(s.inc);
          }
        } finally { fr.scopes.pop(); }
        return;
      }
      case 'forrange': {
        const fr = this.curFrame();
        const coll = this.eval(s.coll);
        let items, owner = null;
        if (coll instanceof Rec && coll.kind === 'adt' && coll.stl) { items = coll.items; owner = coll; }
        else if (coll instanceof Rec && coll.kind === 'arr') items = coll.cells;
        else if (coll instanceof Str) items = [...coll.s];
        else this.err(`range-for needs a container (std::list / std::vector / array): '${exprStr(s.coll)}'`, s.line);
        const t = this.resolveType(s.type);
        for (let k = 0; k < items.length; k++) {
          this.tick(s.line);
          fr.scopes.push(new Map());
          try {
            const sl = { name: s.name, type: t, inited: true };
            if (t.ref) sl.ref = owner ? this.itElem(new StlIt(owner, k), s.line) : { get: () => items[k], set: v => { items[k] = v; }, type: t };
            else { const v = items[k]; if (v instanceof Rec && v.kind === 'obj') { sl.value = this.copyObj(v, { label: s.name }); sl.owns = true; sl.type = t.base === 'auto' ? { base: v.cls, ptr: 0 } : t; } else { sl.type = t.base === 'auto' ? (v instanceof Ptr ? { base: (v.rec && v.rec.cls) || 'void', ptr: 1 } : v === null ? { base: 'void', ptr: 1 } : { base: 'auto', ptr: 0 }) : t; sl.value = t.base === 'auto' ? v : this.coerce(t, v, s.name, s.line); } }
            fr.scopes[fr.scopes.length - 1].set(s.name, sl);
            if (s.binds) {
              const el = t.ref ? sl.ref.get() : sl.value;
              if (!(el instanceof Rec) || el.kind !== 'obj') this.err(`structured binding [${s.binds.join(', ')}] needs pairs or structs`, s.line, 'compile');
              const fn = Object.keys(el.fields); if (fn.length < s.binds.length) this.err(`structured binding: only ${fn.length} members to bind`, s.line, 'compile');
              s.binds.forEach((b, j) => { const flv = this.fieldLV(el, fn[j], s.line); fr.scopes[fr.scopes.length - 1].set(b, { name: b, type: flv.type, ref: flv, inited: true }); });
            }
            this.snap(s.line, `for (${s.binds ? '[' + s.binds.join(', ') + ']' : s.name} : ${exprStr(s.coll)}) → element ${k + 1}/${items.length}`);
            this.stats.loops++;
            try { this.execSub(s.body); } catch (x) { if (x instanceof BreakSig) break; if (!(x instanceof ContinueSig)) throw x; }
          } finally { fr.scopes.pop(); }
        }
        return;
      }
      case 'ret': {
        let v = UNINIT;
        const fr = this.curFrame();
        const rt = this.resolveType(fr.fn.ret);
        let retLV = null;
        if (s.e) {
          const fnm = String(fr.fn.name || ''), bare = fnm.split('::').pop(), cl = String(fr.fn.cls || '').split('<')[0];
          if (fr.fn.isCtor || (cl && bare === cl)) this.err(`returning a value from a constructor — a constructor has no return type, it only builds the object. 'return *this;' belongs in operator=, not in ${cl}(…); just remove it (a bare 'return;' is allowed)`, s.line, 'compile');
          if (fr.fn.isDtor || bare.startsWith('~')) this.err(`returning a value from a destructor — destructors have no return type; remove the value`, s.line, 'compile');
          if (rt.ref && !this.isClassType(rt) && ['id', 'mem', 'idx', 'deref'].includes(s.e.k)) { retLV = this.evalLV(s.e); v = retLV.get(); }
          else v = this.eval(s.e);
          if (rt.base === 'void' && !rt.ptr && !(s.e.k === 'call' && (v === UNINIT || v === undefined))) this.err('return-statement with a value in a void function' + (s.e.line > s.line ? " — did you forget the ';' after 'return'?" : ''), s.line, 'compile');
          if (rt.ref) { /* return by reference: keep value */ }
          else if (this.isClassType(rt)) {
            if (!(v instanceof Rec)) v = this.coerce(rt, v, 'return value', s.line);
            v = v.temp ? v : this.copyObj(v);
            v.temp = true;
          } else v = this.coerce(rt, v, 'return value', s.line);
        } else if ((rt.base !== 'void' || rt.ptr) && !fr.fn.isCtor && !fr.fn.isDtor) this.err(`'return;' with no value in a function returning ${typeStr(rt)}`, s.line, 'compile');
        this.retRoot = v; try { this.snap(s.line, 'return' + (s.e ? ' ' + this.showVal(v) : '')); } finally { this.retRoot = undefined; }
        throw new ReturnSig(v, retLV);
      }
      case 'break': throw new BreakSig();
      case 'cont': throw new ContinueSig();
      case 'throw': {
        const v = s.e ? this.eval(s.e) : UNINIT;
        this.snap(s.line, 'throw ' + (v instanceof Rec ? v.cls : this.showVal(v)));
        this.noteThrow();
        throw new ThrowSig(v, s.line);
      }
      case 'try': {
        try { this.execSub(s.body); }
        catch (x) {
          if (!(x instanceof ThrowSig)) throw x;
          const v = x.v;
          const vc = v instanceof Rec ? v.cls : null;
          const isA = (cn, target) => { for (let k = 0; cn && k < 20; k++) { if (cn === target) return true; const cc = this.classes.get(cn); cn = cc && cc.base; } return false; };
          const h = s.catches.find(c => c.all || (c.type && (c.type.base === vc || c.type.base === 'exception' || (vc && isA(vc, c.type.base)) || (!vc && !this.isClassType(c.type)))));
          if (!h) throw x;
          const fr = this.curFrame();
          const sc = new Map();
          if (h.name) sc.set(h.name, { name: h.name, type: h.type, value: v });
          fr.scopes.push(sc);
          try { this.snap(h.body.line, 'catch: ' + (vc || 'exception')); this.execBlock(h.body); } finally { fr.scopes.pop(); }
        }
        return;
      }
      case 'switch': {
        const v = this.eval(s.e);
        let idx = s.cases.findIndex(c => !c.def && this.cmpVals(v, this.eval(c.v), '==', s.line, { l: s.e, r: c.v }));
        if (idx < 0) idx = s.cases.findIndex(c => c.def);
        this.snap(s.line, 'switch');
        if (idx < 0) return;
        try {
          for (let i = idx; i < s.cases.length; i++) for (const st of s.cases[i].body) this.exec(st);
        } catch (x) { if (!(x instanceof BreakSig)) throw x; }
        return;
      }
    }
    this.err('unsupported statement: ' + s.k, s.line);
  }
  execSub(s) { if (s.k === 'block') this.execBlock(s); else { const fr = this.curFrame(); fr.scopes.push(new Map()); try { this.exec(s); } finally { fr.scopes.pop(); } } }

  // ---------------- harness API ----------------
  harnessFrame(fn) { // pseudo-frame for building/evaluation outside functions
    return { fn: fn || { name: '<test>', params: [], ret: { base: 'void', ptr: 0 }, file: 'harness' }, scopes: [new Map()], thisRec: null, file: 'harness', owned: [] };
  }
  withHarness(f) { const fr = this.harnessFrame(); this.callStack.push(fr); this.mute++; try { return f(); } finally { this.mute--; this.callStack.pop(); } }
  newObject(cls, label, args) { return this.withHarness(() => { const r = this.construct({ base: cls, ptr: 0 }, (args || []).map(v => ({ v })), { label, noCount: true }); r.label = label; return r; }); }
  newNode(cls, fieldVals) {
    const c = this.classes.get(cls);
    if (!c) throw new Error('no class ' + cls);
    const r = this.newRec('obj', cls); r.onHeap = true;
    for (const f of c.fields) r.fields[f.name] = f.name in fieldVals ? fieldVals[f.name] : (f.type.ptr ? null : 0);
    return r;
  }
  buildChain(cls, vals, o = {}) {
    const data = o.data || 'data', next = o.next || 'next', prev = o.prev;
    const nodes = vals.map(v => this.newNode(cls, { [data]: v, [next]: null, ...(prev ? { [prev]: null } : {}) }));
    for (let i = 0; i < nodes.length; i++) {
      if (i + 1 < nodes.length) nodes[i].fields[next] = new Ptr(nodes[i + 1]);
      if (prev && i > 0) nodes[i].fields[prev] = new Ptr(nodes[i - 1]);
    }
    return { head: nodes.length ? new Ptr(nodes[0]) : null, nodes };
  }
  newADT(kind, items, label) { const r = this.newRec('adt', kind); r.adt = kind; r.items = items.slice(); r.label = label; return r; }
  harnessSlot(type, value, name) { const sl = { name, type, value }; const lv = this.slotLV(sl); this.harnessRoots.push(lv); return lv; }
  call(fnOrName, thisRec, args) {
    const fn = typeof fnOrName === 'string' ? null : fnOrName;
    return this.invoke(fn, thisRec, args, 0);
  }
  callMethodByName(rec, name, args) {
    const m = this.withHarness(() => this.findMethod(rec.cls, name, args.length, 0));
    return this.invoke(m, rec, args, 0);
  }
  callFreeByName(name, args) {
    const list = this.funcs.get(name);
    if (!list || !list.length) throw new CppError(`function '${name}' not found — did you change its name or signature?`, 1, 'compile', 'user');
    const fn = list.find(g => g.body && g.params.length === args.length) || list.find(g => g.body);
    if (!fn) throw new CppError(`'${name}' has no body`, 1, 'compile', 'user');
    return this.invoke(fn, null, args, 0);
  }
  leaks(roots) {
    const reach = this.reach(roots);
    return this.recs.filter(r => r.onHeap && !r.deleted && !reach.has(r) && r.kind !== 'exc');
  }
}

