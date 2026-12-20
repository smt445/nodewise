// ============================================================
//  C++ subset lexer + parser (the part of C++ the exercises use)
// ============================================================
class CppError extends Error {
  constructor(msg, line, kind, file) { super(msg); this.line = line; this.kind = kind || 'runtime'; this.file = file; }
}

const BUILTIN_TYPES = new Set(['int','long','short','unsigned','signed','bool','char','double','float','void','size_t','string','auto','ostream','istream','exception','runtime_error','logic_error','out_of_range','invalid_argument','length_error','domain_error','range_error','overflow_error','underflow_error','ostringstream','stringstream','istringstream']);
const ADT_TYPES = new Set(['Stack','Queue']);
const STL_TYPES = new Set(['list','vector','queue','stack','map','set','unordered_map','unordered_set']);
const ASSOC_TYPES = new Set(['map','set','unordered_map','unordered_set']);
const STL_FUNCTORS = new Set(['less','greater']);

// std::pair / make_pair / priority_queue, written in the C++ subset itself and loaded only when a file uses them
const STL_PRELUDE = `template <class T1, class T2>
struct pair {
    T1 first;
    T2 second;
    pair() : first(), second() {}
    pair(const T1 &a, const T2 &b) : first(a), second(b) {}
    bool operator<(const pair<T1, T2> &o) const { return first < o.first || (!(o.first < first) && second < o.second); }
    bool operator>(const pair<T1, T2> &o) const { return o < *this; }
    bool operator<=(const pair<T1, T2> &o) const { return !(o < *this); }
    bool operator>=(const pair<T1, T2> &o) const { return !(*this < o); }
    bool operator==(const pair<T1, T2> &o) const { return first == o.first && second == o.second; }
    bool operator!=(const pair<T1, T2> &o) const { return !(*this == o); }
};
template <class T1, class T2>
pair<T1, T2> make_pair(const T1 &a, const T2 &b) { return pair<T1, T2>(a, b); }
template <class T, class Container = vector<T>, class Compare = less<T> >
class priority_queue {
public:
    priority_queue() {}
    void push(const T &x) {
        h.push_back(x);
        int i = (int)h.size() - 1;
        while (i > 0 && cmp(h[(i - 1) / 2], h[i])) { T t = h[i]; h[i] = h[(i - 1) / 2]; h[(i - 1) / 2] = t; i = (i - 1) / 2; }
    }
    const T &top() const { return h[0]; }
    void pop() {
        h[0] = h[(int)h.size() - 1];
        h.pop_back();
        int i = 0, n = (int)h.size();
        while (true) {
            int l = 2 * i + 1, r = l + 1, b = i;
            if (l < n && cmp(h[b], h[l])) b = l;
            if (r < n && cmp(h[b], h[r])) b = r;
            if (b == i) break;
            T t = h[i]; h[i] = h[b]; h[b] = t; i = b;
        }
    }
    bool empty() const { return h.empty(); }
    int size() const { return (int)h.size(); }
private:
    vector<T> h;
    Compare cmp;
};
`;
const STL_PRELUDE_RE = /\bpair\s*<|\bmake_pair\s*\(|\bpriority_queue\s*<|\b(?:unordered_)?(?:map|set)\s*</;

// C++ integer wrap-around: int / unsigned (32 bit), long long / size_t / unsigned long long (64 bit, exact with BigInt).
// A 64-bit value that does not fit a JS double exactly (|v| > 2^53) is kept as a BigInt; every other integer is a Number.
const P32 = 4294967296, P64 = 18446744073709551616;
if (typeof BigInt.prototype.toJSON !== 'function') BigInt.prototype.toJSON = function () { return this.toString(); };
function normBig(b) { return (b >= -9007199254740991n && b <= 9007199254740991n) ? Number(b) : b; }
function wrapInt(n, ik) {
  if (typeof n === 'bigint') {
    switch (ik || 'i32') {
      case 'i32': return Number(BigInt.asIntN(32, n));
      case 'u32': return Number(BigInt.asUintN(32, n));
      case 'i64': return normBig(BigInt.asIntN(64, n));
      case 'u64': return normBig(BigInt.asUintN(64, n));
      default: return normBig(n);
    }
  }
  if (!isFinite(n)) return n;
  switch (ik || 'i32') {
    case 'i32': if (n >= -2147483648 && n <= 2147483647) return n; n = ((n % P32) + P32) % P32; return n >= 2147483648 ? n - P32 : n;
    case 'u32': if (n >= 0 && n < P32) return n; return ((n % P32) + P32) % P32;
    case 'i64': if (!Number.isInteger(n) || Number.isSafeInteger(n)) return n; return normBig(BigInt.asIntN(64, BigInt(n)));
    case 'u64': if (!Number.isInteger(n) || (n >= 0 && Number.isSafeInteger(n))) return n; return normBig(BigInt.asUintN(64, BigInt(n)));
    default: return n;
  }
}
// the integer type an arithmetic operation is done in (C++ usual arithmetic conversions; long is 64 bit as on Linux)
const IK_RANK = { i32: 1, u32: 2, i64: 3, u64: 4 };
function ikCommon(a, b) {
  if (!a || !b) return null;
  if (a === 'dbl' || b === 'dbl') return 'dbl';
  if (a === b) return a;
  const ra = IK_RANK[a], rb = IK_RANK[b];
  if (!ra || !rb) return null;
  if ((a === 'i64' && b === 'u32') || (a === 'u32' && b === 'i64')) return 'i64';
  return ra > rb ? a : b;
}
// kind of an integer literal from its value, base and suffix (u, l, ll, ul, ull …)
function litKind(v, sfx, hex) {
  const s = (sfx || '').toLowerCase(), u = s.includes('u'), l = s.includes('l');
  const fitsI32 = v >= -2147483648 && v <= 2147483647, fitsU32 = v >= 0 && v <= 4294967295, fitsI64 = v <= 9223372036854775807n;
  if (u) return !l && fitsU32 ? 'u32' : 'u64';
  if (l) return fitsI64 ? 'i64' : 'u64';
  if (fitsI32) return 'i32';
  if (hex && fitsU32) return 'u32';
  return fitsI64 ? 'i64' : 'u64';
}
// cout << number: integers exactly (size_t -1 → 18446744073709551615), doubles like C++'s default (6 significant digits, %g)
function fmtNum(v, prec, fixed) {
  const P = prec === undefined ? 6 : Math.max(prec, 0);
  if (fixed && !Number.isInteger(v) && isFinite(v)) return v.toFixed(P);
  if (P !== 6 && !Number.isInteger(v) && isFinite(v)) {   // setprecision(P) without fixed: P significant digits
    const p = Math.max(P, 1), ex = v.toExponential(p - 1), X = +ex.split('e')[1];
    const strip = t => t.indexOf('.') >= 0 ? t.replace(/0+$/, '').replace(/\.$/, '') : t;
    if (X < -4 || X >= p) return strip(ex.split('e')[0]) + 'e' + (X < 0 ? '-' : '+') + String(Math.abs(X)).padStart(2, '0');
    return strip(v.toFixed(p - 1 - X));
  }
  if (typeof v === 'bigint') return v.toString();
  if (Number.isInteger(v)) { if (Math.abs(v) < 9007199254740992) return String(v); if (v === P64) return '18446744073709551615'; return BigInt(v).toString(); }
  if (!isFinite(v)) return isNaN(v) ? 'nan' : v > 0 ? 'inf' : '-inf';
  const ex = v.toExponential(5), X = +ex.split('e')[1];
  const strip = t => t.indexOf('.') >= 0 ? t.replace(/0+$/, '').replace(/\.$/, '') : t;
  if (X < -4 || X >= 6) return strip(ex.split('e')[0]) + 'e' + (X < 0 ? '-' : '+') + String(Math.abs(X)).padStart(2, '0');
  return strip(v.toFixed(5 - X));
}
function lex(src, file) {
  const toks = []; let i = 0, line = 1; const n = src.length;
  const ops3 = ['<<=', '>>=', '...'];
  const ops2 = ['->','::','++','--','<<','>>','<=','>=','==','!=','&&','||','+=','-=','*=','/=','%=','&=','|=','^='];
  const esc = (ch) => ({ n: '\n', t: '\t', '0': '\0', '\\': '\\', "'": "'", '"': '"', r: '\r', a: '\x07' }[ch] ?? ch);
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f' || c === '\v') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const l0 = line;
      i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; }
      if (i >= n) throw new CppError(`unterminated comment — the '/*' on line ${l0} is never closed with '*/', so everything after it is ignored`, l0, 'compile', file);
      i += 2; continue;
    }
    if (c === '#') { // preprocessor line
      while (i < n && src[i] !== '\n') { if (src[i] === '\\' && src[i + 1] === '\n') { i++; line++; } i++; }
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i; while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
      toks.push({ t: 'id', v: src.slice(i, j), line }); i = j; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i, dbl = false;
      if (c === '0' && /[xX]/.test(src[i + 1] || '')) { j += 2; while (/[0-9a-fA-F]/.test(src[j] || '')) j++; }
      else {
        while (/[0-9]/.test(src[j] || '')) j++;
        if (src[j] === '.') { dbl = true; j++; while (/[0-9]/.test(src[j] || '')) j++; }
        if (/[eE]/.test(src[j] || '')) { dbl = true; j++; if (/[+-]/.test(src[j])) j++; while (/[0-9]/.test(src[j] || '')) j++; }
      }
      const text = src.slice(i, j);
      const s0 = j;
      while (/[uUlLfF]/.test(src[j] || '')) { if (/[fF]/.test(src[j])) dbl = true; j++; }
      let v = Number(text);
      if (!dbl && !Number.isSafeInteger(v)) { try { v = normBig(BigInt(text)); } catch (z) { } }
      toks.push({ t: 'num', v, dbl, sfx: dbl ? '' : src.slice(s0, j), hex: /^0[xX]/.test(text), line }); i = j; continue;
    }
    if (c === '"') {
      let j = i + 1, s = '';
      while (j < n && src[j] !== '"') { if (src[j] === '\\') { s += esc(src[j + 1]); j += 2; } else { if (src[j] === '\n') throw new CppError('Unterminated string literal', line, 'compile', file); s += src[j++]; } }
      toks.push({ t: 'str', v: s, line }); i = j + 1; continue;
    }
    if (c === "'") {
      let j = i + 1, s = '';
      if (src[j] === '\\') { s = esc(src[j + 1]); j += 2; } else { s = src[j]; j++; }
      if (src[j] !== "'") throw new CppError("Bad character literal (a char literal holds exactly one character)", line, 'compile', file);
      toks.push({ t: 'chr', v: s, line }); i = j + 1; continue;
    }
    let op = null;
    for (const o of ops3) if (src.startsWith(o, i)) { op = o; break; }
    if (!op) for (const o of ops2) if (src.startsWith(o, i)) { op = o; break; }
    if (!op) {
      if ('+-*/%<>=!&|^~?:;,.(){}[]'.includes(c)) op = c;
      else throw new CppError(`Unexpected character: '${c}'`, line, 'compile', file);
    }
    toks.push({ t: 'op', v: op, line }); i += op.length;
  }
  toks.push({ t: 'eof', v: '<dosya sonu>', line });
  return toks;
}

// pre-scan for type names (classes, structs, typedefs, template params, *Exception)
function scanTypeNames(toks, set) {
  // set.tp = names used as template parameters; set.real = names that are real classes / typedefs
  if (!set.tp) set.tp = new Set(); if (!set.real) set.real = new Set();
  const inHeader = new Set();               // token indexes inside a template<...> parameter list
  for (let i = 0; i < toks.length; i++) {
    if (toks[i].t === 'id' && toks[i].v === 'template' && toks[i + 1] && toks[i + 1].t === 'op' && toks[i + 1].v === '<') {
      let d = 0, j = i + 1;
      for (; j < toks.length; j++) { const v = toks[j].t === 'op' ? toks[j].v : ''; if (v === '<') d++; else if (v === '>') d--; else if (v === '>>') d -= 2; if (d <= 0) break; inHeader.add(j); }
    }
  }
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.t !== 'id') continue;
    if ((t.v === 'class' || t.v === 'struct' || t.v === 'typename') && toks[i + 1] && toks[i + 1].t === 'id') {
      set.add(toks[i + 1].v);
      if (inHeader.has(i)) set.tp.add(toks[i + 1].v); else if (t.v !== 'typename') set.real.add(toks[i + 1].v);
    }
    if (t.v === 'enum') { let j = i + 1; if (toks[j] && toks[j].t === 'id' && toks[j].v === 'class') j++; if (toks[j] && toks[j].t === 'id') { set.add(toks[j].v); set.real.add(toks[j].v); } }
    if (t.v === 'using' && toks[i + 1] && toks[i + 1].t === 'id' && toks[i + 2] && toks[i + 2].t === 'op' && toks[i + 2].v === '=') { set.add(toks[i + 1].v); set.real.add(toks[i + 1].v); }
    if (t.v === 'typedef') { // typedef ... Name ;
      let j = i + 1; while (toks[j] && !(toks[j].t === 'op' && toks[j].v === ';')) j++;
      if (toks[j - 1] && toks[j - 1].t === 'id') { set.add(toks[j - 1].v); set.real.add(toks[j - 1].v); }
    }
    if (/Exception$/.test(t.v)) { set.add(t.v); set.real.add(t.v); }
  }
}

class Parser {
  constructor(toks, typeNames, file) { this.toks = toks; this.p = 0; this.types = typeNames; this.file = file; this.tscope = []; }
  get cur() { return this.toks[this.p]; }
  peek(k = 1) { return this.toks[Math.min(this.p + k, this.toks.length - 1)]; }
  err(msg, tok) { throw new CppError(msg, (tok || this.cur).line, 'compile', this.file); }
  is(v, tok = this.cur) { return (tok.t === 'op' || tok.t === 'id') && tok.v === v; }
  isOp(v, tok = this.cur) { return tok.t === 'op' && tok.v === v; }
  accept(v) { if (this.is(v)) { return this.toks[this.p++]; } return null; }
  expect(v, what) {
    if (this.is(v)) return this.toks[this.p++];
    const c = this.cur;
    let hint = '';
    if (v === ';') hint = ' — you probably forgot a ; at the end of the previous line';
    this.err(`expected '${v}' before '${c.v}'${what ? ' (' + what + ')' : ''}${hint}`, (v === ';' && this.p > 0) ? this.toks[this.p - 1] : c);
  }
  ident(what) { const t = this.cur; if (t.t !== 'id') this.err(`expected an identifier${what ? ' (' + what + ')' : ''} before '${t.v}'`); this.p++; return t.v; }
  isTypeName(v, i) {
    if (v === 'pair' || v === 'priority_queue' || v === 'function') {   // prelude templates / std::function: a type only when followed by <...> (a variable may be called 'pair')
      const k = i !== undefined ? i : (this.cur && this.cur.v === v ? this.p : -1);
      return k >= 0 && !!this.toks[k + 1] && this.toks[k + 1].v === '<';
    }
    if (BUILTIN_TYPES.has(v) || ADT_TYPES.has(v) || this.types.has(v)) return true;
    if (STL_TYPES.has(v) || STL_FUNCTORS.has(v)) {   // std containers only as types when followed by <...> (a variable may be called 'list')
      const k = i !== undefined ? i : (this.cur && this.cur.v === v ? this.p : -1);
      return k >= 0 && !!this.toks[k + 1] && this.toks[k + 1].v === '<';
    }
    return false;
  }

  // ---------- types ----------
  skipTemplateHeader() { // at 'template' -> returns the parameter names
    this.expect('template'); this.expect('<');
    let depth = 1; const names = []; const defs = [];
    while (depth > 0) {
      const t = this.cur; if (t.t === 'eof') this.err('unterminated template parameter list');
      if (depth === 1 && (t.v === 'class' || t.v === 'typename') && this.peek().t === 'id') {
        this.types.add(this.peek().v); names.push(this.peek().v); this.p += 2;
        if (this.isOp('=')) {
          this.p++; const save = this.p;
          this.tscope.push(names);
          try { defs[names.length - 1] = this.parsePtrRef(this.parseBaseType()); }
          catch (err) { if (!(err instanceof CppError)) throw err; this.p = save; }
          finally { this.tscope.pop(); }
        }
        continue;
      }
      if (this.isOp('<')) depth++;
      else if (this.isOp('>')) depth--;
      else if (this.isOp('>>')) depth -= 2;
      this.p++;
    }
    names.defs = defs;
    return names;
  }
  // a template parameter name (T) used outside the template<...> it belongs to
  checkTParam(base) {
    const tp = this.types.tp, real = this.types.real;
    if (!tp || !tp.has(base) || (real && real.has(base))) return;
    if (this.tscope.some(a => a.includes(base))) return;
    this.err(`'${base}' was not declared in this scope — '${base}' is only a template parameter: it exists only inside a 'template <class ${base}>' declaration. This code is not inside one, so write the real type here (probably int).`);
  }
  parseTemplateArgs() { // at '<'
    this.expect('<'); const args = [];
    if (this.isOp('>')) { this.p++; return args; }
    for (;;) {
      if (this.cur.t === 'num') { args.push({ base: 'int', ptr: 0, num: this.cur.v }); this.p++; }
      else args.push(this.parseFullType());
      if (this.accept(',')) continue;
      if (this.isOp('>')) { this.p++; break; }
      if (this.isOp('>>')) { this.toks[this.p] = { t: 'op', v: '>', line: this.cur.line }; break; }
      this.err("expected '>' in template argument list");
    }
    return args;
  }
  parseBaseType() {
    let cnst = false;
    for (;;) {
      if (this.accept('const')) { cnst = true; continue; }
      if (this.accept('static') || this.accept('inline') || this.accept('volatile') || this.accept('typename') ||
          this.accept('mutable') || this.accept('virtual') || this.accept('explicit') || this.accept('constexpr')) continue;
      if ((this.is('struct') || this.is('class')) && this.peek().t === 'id') { this.p++; continue; }
      break;
    }
    if (this.is('std') && this.isOp('::', this.peek())) this.p += 2;
    let base = this.ident('type name');
    if (base === 'function' && this.isOp('<')) {   // std::function<R(Args)>: holds any callable, typed like auto
      let d = 0;
      do { if (this.isOp('<')) d++; else if (this.isOp('>')) d--; else if (this.isOp('>>')) d -= 2; this.p++; } while (d > 0 && this.cur.t !== 'eof');
      base = 'auto';
    }
    if (this.isOp('::') && this.types.enumTypes && this.peek() && this.types.enumTypes.has(this.peek().v)) { this.p++; base = this.ident(); }   // Class::Enum
    let ik = base === 'int' ? 'i32' : base === 'size_t' ? 'u64' : base === 'long' ? 'i64' : null;   // integer width / signedness
    if (['unsigned', 'signed', 'long', 'short'].includes(base)) {
      let words = [base];
      while (this.cur.t === 'id' && ['int', 'long', 'short', 'char', 'unsigned', 'signed', 'double'].includes(this.cur.v)) words.push(this.ident());
      base = words.includes('char') ? 'char' : words.includes('double') ? 'double' : 'int';
      if (base === 'int') { const u = words.includes('unsigned'), l = words.includes('long'); ik = u ? (l ? 'u64' : 'u32') : (l ? 'i64' : 'i32'); }
    }
    if (base === 'float') base = 'double';
    if (base === 'long' || base === 'short' || base === 'size_t') base = 'int';
    if (!this.isTypeName(base, this.p - 1)) this.err(`'${base}' does not name a type`);
    this.checkTParam(base);
    let args = null;
    if (this.isOp('<') && !BUILTIN_TYPES.has(base)) args = this.parseTemplateArgs();
    if (STL_TYPES.has(base) && this.isOp('::')) {
      this.p++; const w = this.ident('iterator');
      if (!/^(const_)?(reverse_)?iterator$/.test(w)) this.err(`std::${base} has no member type '${w}' here — use ${base}<…>::iterator`);
      while (this.accept('const')) cnst = true;
      return { base: 'stlit', args: [{ base, args, ptr: 0 }], ptr: 0, ref: false, cnst };
    }
    while (this.accept('const')) cnst = true;
    const rt = { base, args, ptr: 0, ref: false, cnst };
    if (ik && base === 'int') rt.ik = ik;
    return rt;
  }
  parsePtrRef(t) {
    t = Object.assign({}, t);
    while (this.isOp('*')) { this.p++; t.ptr++; this.accept('const'); }
    if (this.isOp('&')) { this.p++; t.ref = true; }
    else if (this.isOp('&&')) { this.p++; t.ref = true; }
    return t;
  }
  parseFullType() { return this.parsePtrRef(this.parseBaseType()); }

  // ---------- top level ----------
  parseProgram() {
    const prog = { classes: [], funcs: [], globals: [], typedefs: [] };
    this._prog = prog;
    while (this.cur.t !== 'eof') this.parseTop(prog);
    return prog;
  }
  parseTop(prog) {
    if (this.accept(';')) return;
    if (this.is('template')) {
      const names = this.skipTemplateHeader();
      this.tscope.push(names);
      const nc = prog.classes.length, nf = prog.funcs.length;
      try { if (this.cur.t !== 'eof') this.parseTop(prog); } finally { this.tscope.pop(); }
      if (prog.classes.length > nc) { prog.classes[nc].tparams = names; prog.classes[nc].tdefaults = names.defs || []; }
      if (prog.funcs.length > nf) prog.funcs[nf].tparams = names;
      return;
    }
    if (this.isUsingAlias()) { prog.typedefs.push(this.parseUsingAlias()); return; }
    if (this.is('using')) { while (!this.isOp(';')) this.p++; this.p++; return; }
    if (this.is('namespace')) this.err('namespace definitions are not supported here');
    if (this.is('enum')) { this.parseEnum(prog); return; }
    if (this.is('typedef')) { prog.typedefs.push(this.parseTypedef()); return; }
    if ((this.is('class') || this.is('struct')) && this.peek().t === 'id' &&
        (this.isOp('{', this.peek(2)) || this.isOp(':', this.peek(2)) || this.isOp(';', this.peek(2)))) {
      const c = this.parseClass(); if (c) { prog.classes.push(c); if (c.friendFuncs) prog.funcs.push(...c.friendFuncs); } return;
    }
    if (this.is('friend')) this.err('friend can only appear inside a class');
    const startTok = this.cur;
    const bt = this.parseBaseType();
    // Qualified ctor / dtor: Class<T>::Class(...)  or Class::~Class()
    if (this.isOp('::')) {
      this.p++;
      const cls = bt.base;
      if (this.accept('~')) {
        const nm = this.ident(); if (nm !== cls) this.err('destructor name must match the class name');
        prog.funcs.push(this.parseFuncRest({ name: '~' + cls, cls, ret: { base: 'void', ptr: 0 }, isDtor: true, line: startTok.line }));
        return;
      }
      const nm = this.ident();
      if (nm === cls) { prog.funcs.push(this.parseFuncRest({ name: cls, cls, ret: { base: 'void', ptr: 0 }, isCtor: true, line: startTok.line })); return; }
      this.err(`cannot parse '${cls}::${nm}'`);
    }
    const t = this.parsePtrRef(bt);
    // name possibly qualified
    let name, cls = null;
    if (this.is('operator')) name = this.parseOperatorName();
    else {
      name = this.ident('function or variable name');
      if (this.isOp('<') && this.types.has(name)) this.parseTemplateArgs();
      if (this.isOp('::')) {
        this.p++; cls = name;
        if (this.accept('~')) { this.ident(); name = '~' + cls; }
        else if (this.is('operator')) name = this.parseOperatorName();
        else name = this.ident();
      }
    }
    if (this.isOp('(')) {
      prog.funcs.push(this.parseFuncRest({ name, cls, ret: t, line: startTok.line }));
      return;
    }
    // global variable(s)
    this.p = this.p; // continue declarators
    const decls = this.parseDeclaratorsAfterFirst(bt, t, name, startTok.line);
    prog.globals.push({ k: 'decl', type: bt, decls, line: startTok.line });
  }
  // enum Name { A, B = 5, C };  →  typedef int Name;  const int A = 0, B = 5, C = 6;
  parseEnum(prog) {
    const line = this.cur.line; this.expect('enum');
    let scoped = false; if (this.is('class') || this.is('struct')) { this.p++; scoped = true; }
    let name = null; if (this.cur.t === 'id') name = this.ident();
    if (name) { this.types.add(name); (this.types.enumTypes = this.types.enumTypes || new Set()).add(name); prog.typedefs.push({ name, type: { base: 'int', ptr: 0 } }); }
    if (this.isOp(':')) { this.p++; this.parseBaseType(); }   // enum E : unsigned char {…}
    if (!this.isOp('{')) { this.expect(';'); return; }
    this.p++;
    const decls = []; let next = 0;
    while (!this.isOp('}')) {
      const nm = this.ident('enumerator name'); let v = next;
      if (this.accept('=')) { let neg = false; if (this.accept('-')) neg = true; const t = this.cur; if (t.t !== 'num') this.err('enum values must be integer constants here'); this.p++; v = neg ? -Number(t.v) : Number(t.v); }
      decls.push({ name: scoped && name ? name + '::' + nm : nm, type: { base: 'int', ptr: 0, isConst: true, cnst: true, enumConst: true }, init: { k: 'num', v, line }, line });
      next = v + 1;
      if (!this.accept(',')) break;
    }
    this.expect('}'); this.expect(';');
    prog.globals.push({ k: 'decl', type: { base: 'int', ptr: 0 }, decls, line });
  }
  skipBalancedUntilSemi() {
    let d = 0;
    while (this.cur.t !== 'eof') {
      if (this.isOp('{')) d++;
      else if (this.isOp('}')) d--;
      else if (this.isOp(';') && d === 0) { this.p++; return; }
      this.p++;
    }
  }
  isUsingAlias() { return this.is('using') && this.peek().t === 'id' && this.peek(2).t === 'op' && this.peek(2).v === '='; }
  parseUsingAlias() {   // using Name = Type;
    this.expect('using'); const name = this.ident('alias name'); this.expect('=');
    const t = this.parseFullType(); this.types.add(name); this.expect(';');
    return { name, type: t };
  }
  parseTypedef() {
    this.expect('typedef');
    const t = this.parseFullType();
    const name = this.ident('typedef name');
    this.types.add(name);
    this.expect(';');
    return { name, type: t };
  }
  parseOperatorName() {
    this.expect('operator');
    const t = this.cur;
    if (this.isOp('(')) { this.p++; this.expect(')'); return 'operator()'; }
    if (this.isOp('[')) { this.p++; this.expect(']'); return 'operator[]'; }
    if (t.t === 'op') { this.p++; return 'operator' + t.v; }
    this.err('cannot parse operator name');
  }
  parseParams() {
    this.expect('(');
    const params = [];
    if (this.accept(')')) return params;
    if (this.is('void') && this.isOp(')', this.peek())) { this.p += 2; return params; }
    for (;;) {
      const bt = this.parseBaseType();
      let t = this.parsePtrRef(bt);
      let name = null;
      if (this.cur.t === 'id') name = this.ident();
      while (this.isOp('[')) { // array param -> pointer
        this.p++; while (!this.isOp(']')) this.p++; this.p++;
        t = Object.assign({}, t, { ptr: t.ptr + 1, arrParam: true });
      }
      let def = null;
      if (this.accept('=')) def = this.parseAssign();
      params.push({ type: t, name, def });
      if (this.accept(',')) continue;
      this.expect(')', 'parameter list'); break;
    }
    return params;
  }
  parseFuncRest(fn) {
    if (this._static) fn.isStatic = true;
    this._static = false;
    fn.params = this.parseParams();
    fn.file = this.file;
    for (;;) {
      if (this.accept('const')) { fn.isConst = true; continue; }
      if (this.is('throw')) { this.p++; this.expect('('); while (!this.isOp(')')) this.p++; this.p++; fn.dynThrow = true; continue; }
      if (this.accept('noexcept') || this.accept('override')) continue;
      break;
    }
    if (this.accept(';')) { fn.proto = true; return fn; }
    if (this.isOp('=')) { this.p++; this.ident(); this.expect(';'); fn.proto = true; return fn; } // = default/delete
    if (this.isOp(':')) {
      this.p++; fn.init = [];
      for (;;) {
        let nm = this.ident('member initializer');
        while (this.isOp('::')) { this.p++; nm = this.ident('member initializer'); }   // std::runtime_error(…)
        if (this.isOp('<')) this.parseTemplateArgs();
        let args;
        if (this.isOp('{')) { this.p++; args = this.parseArgsUntil('}'); }
        else { this.expect('('); args = this.parseArgsUntil(')'); }
        fn.init.push({ name: nm, args });
        if (this.accept(',')) continue; break;
      }
    }
    if (!this.isOp('{')) this.err("expected '{' to start the function body");
    fn.body = this.parseBlock();
    fn.endLine = this.toks[this.p - 1].line;
    return fn;
  }
  parseArgsUntil(close) {
    const args = [];
    if (this.accept(close)) return args;
    for (;;) { args.push(this.parseAssign()); if (this.accept(',')) continue; this.expect(close); break; }
    return args;
  }
  parseClass() {
    const kw = this.ident(); const name = this.ident();
    this.types.add(name);
    if (this.accept(';')) return null;
    const cls = { name, fields: [], methods: [], isStruct: kw === 'struct', line: this.cur.line, file: this.file };
    let memberT = 0;   // member templates: their parameters stay visible until the class ends
    if (this.accept(':')) { cls.hasBase = true; while (!this.isOp('{')) { const t = this.cur; if (t.t === 'id' && !['public', 'private', 'protected', 'virtual', 'std'].includes(t.v) && !cls.base) cls.base = t.v; this.p++; } }
    this.expect('{');
    while (!this.isOp('}')) {
      if (this.cur.t === 'eof') this.err(`class '${name}' is not closed (missing '}')`);
      if ((this.is('public') || this.is('private') || this.is('protected')) && this.isOp(':', this.peek())) { this.p += 2; continue; }
      if (this.accept(';')) continue;
      if (this.is('template')) { this.tscope.push(this.skipTemplateHeader()); memberT++; continue; }
      if (this.is('friend') && !['class', 'struct', 'typename'].includes(this.peek().v)) {   // friend function: a free function
        this.p++;
        const tmp = { classes: [], funcs: [], globals: [], typedefs: [] };
        this.parseTop(tmp);
        (cls.friendFuncs = cls.friendFuncs || []).push(...tmp.funcs.filter(f => f.body).map(f => Object.assign(f, { friendOf: name })));
        continue;
      }
      if (this.is('friend')) { // skip friend class declarations
        let d = 0;
        while (this.cur.t !== 'eof') {
          if (this.isOp('{')) d++;
          else if (this.isOp('}')) { d--; if (d === 0) { this.p++; break; } }
          else if (this.isOp(';') && d === 0) { this.p++; break; }
          this.p++;
        }
        continue;
      }
      if (this.is('typedef')) { const td = this.parseTypedef(); if (this._prog) this._prog.typedefs.push(td); continue; }
      if (this.isUsingAlias()) { const td = this.parseUsingAlias(); if (this._prog) this._prog.typedefs.push(td); continue; }
      if (this.is('enum')) { if (this._prog) this.parseEnum(this._prog); else this.skipBalancedUntilSemi(); continue; }
      const line = this.cur.line;
      this._static = false;
      while (this.is('virtual') || this.is('explicit') || this.is('inline') || this.is('static')) { if (this.is('static')) this._static = true; this.p++; }
      if (this.isOp('~')) {
        this.p++; this.ident();
        const f = this.parseFuncRest({ name: '~' + name, cls: name, ret: { base: 'void', ptr: 0 }, isDtor: true, line });
        cls.methods.push(f); continue;
      }
      if (this.is(name) && this.isOp('(', this.peek())) {
        this.p++;
        const f = this.parseFuncRest({ name, cls: name, ret: { base: 'void', ptr: 0 }, isCtor: true, line });
        cls.methods.push(f); continue;
      }
      const bt = this.parseBaseType();
      const t = this.parsePtrRef(bt);
      let mname;
      if (this.is('operator')) mname = this.parseOperatorName(); else mname = this.ident('member name');
      if (this.isOp('(')) {
        const f = this.parseFuncRest({ name: mname, cls: name, ret: t, line });
        cls.methods.push(f); continue;
      }
      // fields
      const decls = this.parseDeclaratorsAfterFirst(bt, t, mname, line);
      for (const d of decls) cls.fields.push({ name: d.name, type: d.type, arr: d.arr, init: d.init, isStatic: !!this._static });
    }
    while (memberT-- > 0) this.tscope.pop();
    this.expect('}'); this.expect(';', 'after class definition');
    return cls;
  }
  parseDeclaratorsAfterFirst(bt, firstType, firstName, line) {
    const decls = [];
    let t = firstType, name = firstName;
    for (;;) {
      const d = { name, type: t, line };
      while (this.isOp('[')) {
        this.p++;
        if (this.isOp(']')) { d.arr = d.arr || []; d.arr.push(null); this.p++; }
        else { const e = this.parseExpr(); this.expect(']'); d.arr = d.arr || []; d.arr.push(e); }
      }
      if (this.accept('=')) {
        if (this.isOp('{')) { this.p++; d.brace = this.parseArgsUntil('}'); }
        else d.init = this.parseAssign();
      } else if (this.isOp('(')) {
        this.p++; d.ctorArgs = this.parseArgsUntil(')');
      } else if (this.isOp('{')) {
        this.p++; d.brace = this.parseArgsUntil('}');
      }
      decls.push(d);
      if (this.accept(',')) { t = this.parsePtrRef(bt); name = this.ident('variable name'); if (firstType.ptr > 0 && !t.ptr && !t.ref) t = Object.assign({}, t, { starTrap: firstType.ptr }); continue; }
      this.expect(';', 'after declaration');
      break;
    }
    return decls;
  }

  // ---------- statements ----------
  parseBlock() {
    const line = this.cur.line;
    this.expect('{');
    const body = [];
    while (!this.isOp('}')) {
      if (this.cur.t === 'eof') this.err("block is not closed — missing '}'", this.toks[this.p - 1]);
      body.push(this.parseStmt());
    }
    const end = this.expect('}');
    return { k: 'block', body, line, endLine: end.line };
  }
  looksLikeDecl() {
    let i = this.p;
    const T = this.toks;
    while (T[i].t === 'id' && ['const', 'static', 'unsigned', 'signed', 'long', 'short', 'struct', 'class', 'typename'].includes(T[i].v)) {
      if (['unsigned', 'signed', 'long', 'short'].includes(T[i].v)) return true;
      i++;
    }
    if (T[i].t === 'id' && T[i].v === 'std' && T[i + 1].v === '::') i += 2;
    const t = T[i];
    if (t.t !== 'id' || !this.isTypeName(t.v, i)) return false;
    let nx = T[i + 1];
    if (nx.t === 'op' && nx.v === '::' && this.types.enumTypes && T[i + 2] && this.types.enumTypes.has(T[i + 2].v)) { i += 2; nx = T[i + 1]; }   // Class::Enum x
    if (nx.t === 'op' && (nx.v === '(' || nx.v === '::' || nx.v === '.' || nx.v === '->' || nx.v === '{')) return false;
    if (nx.t === 'op' && nx.v === '<') {
      // template type: find matching '>' then expect id/*/&
      let d = 0, j = i + 1;
      for (; j < T.length; j++) {
        if (T[j].v === '<') d++; else if (T[j].v === '>') { d--; if (d === 0) break; } else if (T[j].v === '>>') { d -= 2; if (d <= 0) break; }
        else if (T[j].v === ';' || T[j].v === '{') return false;
      }
      const after = T[j + 1];
      if (after && after.v === '::' && STL_TYPES.has(t.v) && T[j + 2] && /^(const_)?(reverse_)?iterator$/.test(T[j + 2].v)) return T[j + 3] && T[j + 3].t === 'id';
      return after && (after.t === 'id' || after.v === '*' || after.v === '&');
    }
    return nx.t === 'id' || (nx.t === 'op' && (nx.v === '*' || nx.v === '&' || nx.v === '&&'));
  }
  parseStmt() {
    const t = this.cur, line = t.line;
    if (this.isOp('{')) return this.parseBlock();
    if (this.isOp(';')) { this.p++; return { k: 'empty', line }; }
    if (t.t === 'id') {
      switch (t.v) {
        case 'if': {
          this.p++; this.expect('('); const c = this.parseCond(); this.expect(')');
          const th = this.parseStmt(); let el = null;
          if (this.accept('else')) el = this.parseStmt();
          if (c.cdecl) { // { T* p = init; if (p) ... }
            const d = c.cdecl; d.decls[0].init = c.init;
            return { k: 'block', body: [d, { k: 'if', c: { k: 'id', name: c.name, line }, t: th, f: el, line }], line };
          }
          return { k: 'if', c, t: th, f: el, line };
        }
        case 'while': {
          this.p++; this.expect('('); const c = this.parseCond(); this.expect(')');
          if (c.cdecl) { // { T* p; while ((p = init)) ... }
            return { k: 'block', body: [c.cdecl, { k: 'while', c: { k: 'assign', op: '=', l: { k: 'id', name: c.name, line }, r: c.init, line }, body: this.parseStmt(), line }], line };
          }
          return { k: 'while', c, body: this.parseStmt(), line };
        }
        case 'do': {
          this.p++; const body = this.parseStmt(); const wl = this.cur.line; this.expect('while'); this.expect('(');
          const c = this.parseExpr(); this.expect(')'); this.expect(';');
          return { k: 'do', body, c, line, cline: wl };
        }
        case 'for': {
          this.p++; this.expect('(');
          if (this.looksLikeDecl()) {   // range-based for:  for (T x : container)
            const save = this.p;
            try {
              const t = this.parsePtrRef(this.parseBaseType());
              let binds = null, name;
              if (this.isOp('[')) { this.p++; binds = []; for (;;) { binds.push(this.ident()); if (this.accept(',')) continue; this.expect(']'); break; } name = '__elem'; }
              else name = this.ident();
              if (this.isOp(':')) { this.p++; const coll = this.parseExpr(); this.expect(')'); return { k: 'forrange', type: t, name, binds, coll, body: this.parseStmt(), line }; }
            } catch (err) { if (!(err instanceof CppError)) throw err; }
            this.p = save;
          }
          let init = null;
          if (!this.isOp(';')) init = this.looksLikeDecl() ? this.parseDecl() : { k: 'expr', e: this.parseExpr(), line: this.cur.line };
          if (!init || init.k !== 'decl') this.expect(';');
          const c = this.isOp(';') ? null : this.parseExpr(); this.expect(';');
          const inc = this.isOp(')') ? null : this.parseExpr(); this.expect(')');
          return { k: 'for', init, c, inc, body: this.parseStmt(), line };
        }
        case 'return': {
          this.p++; const e = this.isOp(';') ? null : this.parseExpr(); this.expect(';');
          return { k: 'ret', e, line };
        }
        case 'break': this.p++; this.expect(';'); return { k: 'break', line };
        case 'continue': this.p++; this.expect(';'); return { k: 'cont', line };
        case 'throw': {
          this.p++; const e = this.isOp(';') ? null : this.parseExpr(); this.expect(';');
          return { k: 'throw', e, line };
        }
        case 'try': {
          this.p++; const body = this.parseBlock(); const catches = [];
          while (this.is('catch')) {
            this.p++; this.expect('(');
            if (this.isOp('...')) { this.p++; this.expect(')'); catches.push({ all: true, body: this.parseBlock() }); continue; }
            const ty = this.parseFullType(); let nm = null; if (this.cur.t === 'id') nm = this.ident();
            this.expect(')'); catches.push({ type: ty, name: nm, body: this.parseBlock() });
          }
          if (!catches.length) this.err('expected catch after try block');
          return { k: 'try', body, catches, line };
        }
        case 'switch': {
          this.p++; this.expect('('); const e = this.parseExpr(); this.expect(')'); this.expect('{');
          const cases = []; let curCase = null;
          while (!this.isOp('}')) {
            if (this.accept('case')) { const v = this.parseTernary(); this.expect(':'); curCase = { v, body: [], line: this.cur.line }; cases.push(curCase); continue; }
            if (this.accept('default')) { this.expect(':'); curCase = { def: true, body: [] }; cases.push(curCase); continue; }
            if (!curCase) this.err('expected case inside switch');
            curCase.body.push(this.parseStmt());
          }
          this.p++;
          return { k: 'switch', e, cases, line };
        }
        case 'else': this.err("'else' without a previous 'if' — check the braces of your if block");
        case 'template': this.err('a template declaration cannot appear inside a function');
      }
      if (this.looksLikeDecl()) return this.parseDecl();
    }
    const e = this.parseExpr();
    this.expect(';', 'after expression');
    return { k: 'expr', e, line };
  }
  parseCond() {
    // if (ListNode* p = front) / while (T* x = f()): declare, then test the variable
    if (this.looksLikeDecl()) {
      const line = this.cur.line;
      const bt = this.parseBaseType();
      const t = this.parsePtrRef(bt);
      const name = this.ident('variable name');
      this.expect('=', "in a declaration inside a condition (write: Type* name = value)");
      const init = this.parseAssign();
      if (this.isOp(';')) this.err(`this is a for-loop header (start; condition; step), but 'while' takes only a condition — write: for (${bt.base} ${name} = …; …; ${name}++)`);
      return { cdecl: { k: 'decl', type: bt, decls: [{ name, type: t, line }], line }, name, init, line };
    }
    return this.parseExpr();
  }
  parseDecl() {
    const line = this.cur.line;
    const bt = this.parseBaseType();
    const t = this.parsePtrRef(bt);
    const name = this.ident('variable name');
    if (this.isOp('(') && this.cur.line === line) {
      // could be a function prototype inside function (rare) - treat as ctor args
    }
    const decls = this.parseDeclaratorsAfterFirst(bt, t, name, line);
    return { k: 'decl', type: bt, decls, line };
  }

  // ---------- expressions ----------
  parseExpr() {
    let e = this.parseAssign();
    while (this.isOp(',')) { const line = this.cur.line; this.p++; const r = this.parseAssign(); e = { k: 'comma', l: e, r, line }; }
    return e;
  }
  parseAssign() {
    const l = this.parseTernary();
    const t = this.cur;
    if (t.t === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='].includes(t.v)) {
      this.p++;
      if (t.v === '=' && this.isOp('{')) { this.p++; const args = this.parseArgsUntil('}'); return { k: 'assign', op: '=', l, r: { k: 'brace', args, line: t.line }, line: t.line }; }
      const r = this.parseAssign();
      return { k: 'assign', op: t.v, l, r, line: t.line };
    }
    return l;
  }
  parseTernary() {
    const c = this.parseBin(0);
    if (this.isOp('?')) {
      const line = this.cur.line; this.p++;
      const a = this.parseAssign(); this.expect(':'); const b = this.parseAssign();
      return { k: 'tern', c, a, b, line };
    }
    return c;
  }
  parseBin(level) {
    const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    if (level >= LEVELS.length) return this.parseUnary();
    let l = this.parseBin(level + 1);
    for (;;) {
      const t = this.cur;
      if (t.t === 'op' && LEVELS[level].includes(t.v)) {
        this.p++;
        const r = this.parseBin(level + 1);
        l = { k: 'bin', op: t.v, l, r, line: t.line };
      } else break;
    }
    return l;
  }
  parseUnary() {
    const t = this.cur, line = t.line;
    if (t.t === 'op') {
      if (t.v === '!' || t.v === '-' || t.v === '+' || t.v === '~') { this.p++; return { k: 'un', op: t.v, e: this.parseUnary(), line }; }
      if (t.v === '++' || t.v === '--') { this.p++; return { k: 'pre', op: t.v, e: this.parseUnary(), line }; }
      if (t.v === '*') { this.p++; return { k: 'deref', e: this.parseUnary(), line }; }
      if (t.v === '&') { this.p++; return { k: 'addr', e: this.parseUnary(), line }; }
      if (t.v === '(' && this.isCastAhead()) {
        this.p++; const ty = this.parseFullType(); this.expect(')');
        return { k: 'cast', type: ty, e: this.parseUnary(), line };
      }
    }
    if (t.t === 'id') {
      if (t.v === 'new') return this.parseNew();
      if (t.v === 'delete') {
        this.p++; let arr = false;
        if (this.isOp('[')) { this.p++; this.expect(']'); arr = true; }
        return { k: 'delete', e: this.parseUnary(), arr, line };
      }
      if (t.v === 'sizeof') this.err('sizeof is not supported here');
      if (['static_cast', 'const_cast', 'reinterpret_cast', 'dynamic_cast'].includes(t.v)) {
        this.p++; this.expect('<'); const ty = this.parseFullType(); this.expect('>'); this.expect('(');
        const e = this.parseExpr(); this.expect(')');
        return this.parsePostfix({ k: 'cast', type: ty, e, line });
      }
    }
    return this.parsePostfix(this.parsePrimary());
  }
  isCastAhead() { // '(' Type ')' followed by something
    const T = this.toks; let i = this.p + 1;
    const i0 = i;
    while (T[i].t === 'id' && ['const', 'unsigned', 'signed', 'long', 'short'].includes(T[i].v)) i++;
    if (i > i0 && T[i].v === ')' && T[i - 1].v !== 'const') return true;   // (long long)x, (unsigned)x
    if (T[i].t !== 'id' || !this.isTypeName(T[i].v)) return false;
    if (ADT_TYPES.has(T[i].v) || (this.types.has(T[i].v) && !BUILTIN_TYPES.has(T[i].v))) {
      // (Node<T>*) ptr casts are rare; only accept if followed by * or ) directly
    }
    i++;
    if (T[i].v === '<') { let d = 0; for (; i < T.length; i++) { if (T[i].v === '<') d++; else if (T[i].v === '>') { d--; if (d === 0) { i++; break; } } } }
    while (T[i].v === '*' || T[i].v === '&') i++;
    return T[i].v === ')';
  }
  parseNew() {
    const line = this.cur.line; this.p++;
    const bt = this.parseBaseType();
    let t = Object.assign({}, bt);
    while (this.isOp('*')) { this.p++; t.ptr++; }
    if (this.isOp('[')) {
      this.p++; const n = this.parseExpr(); this.expect(']');
      const node = { k: 'new', type: t, arr: n, line };
      if (this.isOp('(')) { this.p++; this.expect(')', "— only '()' (all zero) is allowed after new T[n]"); node.zero = true; }
      else if (this.isOp('{')) { this.p++; node.zero = true; node.init = this.parseArgsUntil('}'); }
      return node;
    }
    if (this.isOp('(')) { this.p++; const args = this.parseArgsUntil(')'); return { k: 'new', type: t, args, parens: true, line }; }
    if (this.isOp('{')) { this.p++; const args = this.parseArgsUntil('}'); return { k: 'new', type: t, brace: args, line }; }
    return { k: 'new', type: t, args: [], parens: false, line };
  }
  parsePrimary() {
    const t = this.cur, line = t.line;
    if (t.t === 'num') { this.p++; return { k: 'num', v: t.v, dbl: t.dbl, ik: t.dbl ? 'dbl' : litKind(t.v, t.sfx, t.hex), line }; }
    if (t.t === 'chr') { this.p++; return { k: 'chr', v: t.v, line }; }
    if (t.t === 'str') { let s = ''; while (this.cur.t === 'str') { s += this.cur.v; this.p++; } return { k: 'str', v: s, line }; }
    if (this.isOp('(')) { this.p++; const e = this.parseExpr(); this.expect(')'); return e; }
    if (this.isOp('{')) { this.p++; const args = this.parseArgsUntil('}'); return { k: 'brace', args, line }; }
    if (this.isOp('[')) {   // lambda: [capture](params) mutable -> ret { body }
      this.p++; while (!this.isOp(']')) { if (this.cur.t === 'eof') this.err("expected ']' to close the lambda's capture list"); this.p++; } this.p++;
      const fn = { name: 'lambda', params: [], ret: { base: 'auto', ptr: 0 }, file: this.file, line, isLambda: true };
      if (this.isOp('(')) fn.params = this.parseParams();
      for (;;) { if (this.accept('mutable') || this.accept('noexcept') || this.accept('constexpr')) continue; break; }
      if (this.isOp('->')) { this.p++; fn.ret = this.parsePtrRef(this.parseBaseType()); }
      if (!this.isOp('{')) this.err("expected '{' to start the lambda's body");
      fn.body = this.parseBlock(); fn.endLine = this.toks[this.p - 1].line;
      return { k: 'lambda', fn, line };
    }
    if (t.t === 'id') {
      const v = t.v;
      if (v === 'true' || v === 'false') { this.p++; return { k: 'bool', v: v === 'true', line }; }
      if (v === 'nullptr' || v === 'NULL') { this.p++; return { k: 'null', src: v, line }; }
      if (v === 'this') { this.p++; return { k: 'this', line }; }
      if (v === 'std' && this.isOp('::', this.peek())) { this.p += 2; return this.parsePrimary(); }
      if (v === 'numeric_limits' && this.isOp('<', this.peek())) {
        this.p += 2; const bt = this.parseBaseType(); this.expect('>'); this.expect('::'); const fn = this.ident(); this.expect('('); this.expect(')');
        const L = { int: [-2147483648, 2147483647], long: [-9223372036854775808n, 9223372036854775807n], unsigned: [0, 4294967295], size_t: [0, 18446744073709551615n], short: [-32768, 32767], char: [-128, 127], bool: [0, 1], double: [-1.7976931348623157e308, 1.7976931348623157e308], float: [-3.4028234663852886e38, 3.4028234663852886e38] };
        const fl = bt.base === 'double' || bt.base === 'float';
        const r = bt.base === 'int' ? L[{ i32: 'int', u32: 'unsigned', i64: 'long', u64: 'size_t' }[bt.ik || 'i32']] : (L[bt.base] || L.int);
        const val = fn === 'max' ? r[1] : fn === 'lowest' ? r[0] : fn === 'min' ? (fl ? (bt.base === 'double' ? 2.2250738585072014e-308 : 1.1754943508222875e-38) : r[0]) : 0;
        return { k: 'num', v: val, dbl: fl, ik: fl ? 'dbl' : bt.base === 'int' ? (bt.ik || 'i32') : 'i32', line };
      }
      if (this.isTypeName(v) && !['auto'].includes(v)) {
        // constructor-call expression: Type(args), Type<..>(args), Type{...}; or Class::member
        const save = this.p;
        const bt = this.parseBaseType();
        if (this.isOp('(')) { this.p++; const args = this.parseArgsUntil(')'); return { k: 'ctor', type: bt, args, line }; }
        if (this.isOp('{')) { this.p++; const args = this.parseArgsUntil('}'); return { k: 'ctor', type: bt, args, brace: true, line }; }
        if (this.isOp('::')) { this.p++; const nm = this.ident(); return { k: 'scope', cls: bt.base, name: nm, line }; }
        this.p = save;
        this.err(`'${v}' is a type name; expected an expression`);
      }
      this.p++;
      return { k: 'id', name: v, line };
    }
    this.err(`expected an expression before '${t.v}'`);
  }
  parsePostfix(e) {
    for (;;) {
      const t = this.cur, line = t.line;
      if (this.isOp('(')) { this.p++; const args = this.parseArgsUntil(')'); e = { k: 'call', f: e, args, line }; continue; }
      if (this.isOp('[')) { this.p++; const i = this.parseExpr(); this.expect(']'); e = { k: 'idx', e, i, line }; continue; }
      if (this.isOp('.') || this.isOp('->')) {
        this.p++;
        let name;
        if (this.is('operator')) name = this.parseOperatorName();
        else if (this.isOp('~')) { this.p++; name = '~' + this.ident(); }
        else name = this.ident('member name');
        e = { k: 'mem', e, name, arrow: t.v === '->', line }; continue;
      }
      if (this.isOp('++') || this.isOp('--')) { this.p++; e = { k: 'post', op: t.v, e, line }; continue; }
      break;
    }
    return e;
  }
}

function parseSource(src, file, typeNames) {
  const toks = lex(src, file);
  const P = new Parser(toks, typeNames, file);
  return P.parseProgram();
}

// expression printer (for error messages)
function exprStr(e) {
  if (!e) return '';
  switch (e.k) {
    case 'num': return String(e.v);
    case 'chr': return JSON.stringify(e.v).replace(/^"|"$/g, "'");
    case 'str': return JSON.stringify(e.v);
    case 'bool': return String(e.v);
    case 'null': return e.src || 'nullptr';
    case 'id': return e.name;
    case 'this': return 'this';
    case 'bin': return `${exprStr(e.l)} ${e.op} ${exprStr(e.r)}`;
    case 'assign': return `${exprStr(e.l)} ${e.op} ${exprStr(e.r)}`;
    case 'un': return e.op + exprStr(e.e);
    case 'pre': return e.op + exprStr(e.e);
    case 'post': return exprStr(e.e) + e.op;
    case 'deref': return '*' + exprStr(e.e);
    case 'addr': return '&' + exprStr(e.e);
    case 'tern': return `${exprStr(e.c)} ? ${exprStr(e.a)} : ${exprStr(e.b)}`;
    case 'call': return `${exprStr(e.f)}(${e.args.map(exprStr).join(', ')})`;
    case 'mem': return `${exprStr(e.e)}${e.arrow ? '->' : '.'}${e.name}`;
    case 'idx': return `${exprStr(e.e)}[${exprStr(e.i)}]`;
    case 'new': return `new ${typeStr(e.type)}${e.arr ? '[' + exprStr(e.arr) + ']' + (e.init ? '{…}' : e.zero ? '()' : '') : e.args && e.args.length ? '(' + e.args.map(exprStr).join(', ') + ')' : ''}`;
    case 'delete': return `delete${e.arr ? '[]' : ''} ${exprStr(e.e)}`;
    case 'ctor': return `${typeStr(e.type)}(${e.args.map(exprStr).join(', ')})`;
    case 'cast': return `(${typeStr(e.type)})${exprStr(e.e)}`;
    case 'scope': return `${e.cls}::${e.name}`;
    case 'comma': return `${exprStr(e.l)}, ${exprStr(e.r)}`;
    case 'brace': return `{${e.args.map(exprStr).join(', ')}}`;
    case 'lambda': return '[](…){…}';
  }
  return '?';
}
function typeStr(t) {
  if (!t) return '?';
  if (t.base === 'stlit' && t.args) return (t.cnst ? 'const ' : '') + typeStr(t.args[0]) + '::iterator';
  let s = (t.cnst ? 'const ' : '') + t.base;
  if (t.args) s += '<' + t.args.map(a => a.num !== undefined ? a.num : typeStr(a)).join(', ') + '>';
  s += '*'.repeat(t.ptr || 0);
  if (t.ref) s += '&';
  return s;
}

