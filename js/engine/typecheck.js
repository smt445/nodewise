// ============================================================
//  Static type check (what g++ rejects before the program ever runs).
//  Conservative: a type we cannot know for sure is UNKNOWN and never produces an error.
// ============================================================
function typeCheck(I) {
  const U = null;                                  // unknown type
  const ARITH = new Set(['int', 'bool', 'char', 'double']);
  const ADT = { Stack: { isEmpty: [0, 'bool'], push: [1, 'void', true], pop: [0, 'T'], peek: [0, 'T'], makeEmpty: [0, 'void'] },
                Queue: { isEmpty: [0, 'bool'], enqueue: [1, 'void', true], dequeue: [0, 'T'], peek: [0, 'T'], makeEmpty: [0, 'void'] } };
  const T = (base, ptr, args) => ({ base, ptr: ptr || 0, args: args || null });
  const show = t => !t ? '?' : t.lit === 'str' ? 'const char*' : t.lit === 'null' ? 'nullptr' : (t.cnst && t.ptr ? 'const ' : '') + t.base + (t.args ? '<' + t.args.map(show).join(', ') + '>' : '') + '*'.repeat(t.ptr || 0);
  const fail = (msg, line, file) => { throw new CppError(msg, line, 'compile', file); };
  const resolve = t => { let k = 0; while (t && I.typedefs.has(t.base) && k++ < 5) { const d = I.typedefs.get(t.base); t = Object.assign({}, d, { ptr: (d.ptr || 0) + (t.ptr || 0) }); } return t; };
  const isClass = b => I.classes.has(b);
  const isAdt = b => ADT[b] && !I.classes.has(b) && I.adtExc;
  // free functions incl. prototypes, from every file
  const FREE = new Map();
  for (const { prog } of I.progs || []) for (const f of prog.funcs) if (!f.cls) { const l = FREE.get(f.name) || []; l.push(f); FREE.set(f.name, l); }

  function subst(t, cls, args) {
    if (!t) return U;
    t = resolve(t);
    if (cls && cls.tparams && args && t.base === cls.name && !t.args) t = Object.assign({}, t, { args });   // injected class name: Node* inside Node<T>
    if (cls && cls.tparams && args) { const i = cls.tparams.indexOf(t.base); if (i >= 0 && args[i]) { const a = resolve(args[i]); return Object.assign({}, a, { ptr: (a.ptr || 0) + (t.ptr || 0) }); } }
    if (t.args && cls && cls.tparams && args) return Object.assign({}, t, { args: t.args.map(a => subst(a, cls, args)) });
    return t;
  }
  const tparamOf = (ctx, b) => (ctx.tparams || []).includes(b);
  // can a value of type s be put into a variable of type d?   returns an error message or null
  function compat(d, s, ctx) {
    if (!d || !s) return null;
    d = resolve(d); s = s.lit ? s : resolve(s);
    // a template parameter T is an opaque VALUE type: it never turns into a node pointer or back
    if (tparamOf(ctx, d.base) && !d.ptr) return s.ptr > 0 && !s.lit ? `cannot convert '${show(s)}' to '${d.base}' — the right side is a pointer (an address), not a value${isClass(s.base) ? ' (did you forget ->data / ->item?)' : ''}` : null;
    if (s.base && tparamOf(ctx, s.base) && !s.ptr) return d.ptr > 0 && !tparamOf(ctx, d.base) ? `cannot convert '${s.base}' to '${show(d)}' — you are putting a value where an address (pointer) is needed` + (s.fromData ? ` (did you mean ->next instead of ->${s.fromData}?)` : '') : null;
    if (d.base === 'void' && !d.ptr) return null;
    if (d.ptr > 0) {
      if (s.lit === 'null') return null;
      if (s.lit === 'num') return s.v === 0 ? null : `invalid conversion from 'int' to '${show(d)}'`;
      if (s.lit === 'str') return d.base === 'char' && d.ptr === 1 ? null : `cannot convert 'const char*' to '${show(d)}'`;
      if (!s.ptr) {
        if (isClass(s.base) || isAdt(s.base)) return `cannot convert '${show(s)}' to '${show(d)}' — the right side is an object, not a pointer` + (isClass(s.base) ? ` (did you write * or -> where you did not need it?)` : '');
        if (ARITH.has(s.base)) return `invalid conversion from '${s.base}' to '${show(d)}' — you are putting a value where an address (pointer) is needed` + (s.fromData ? ` (did you mean ->next instead of ->${s.fromData}?)` : '');
        return null;
      }
      if (s.ptr !== d.ptr) return d.base === 'void' || s.base === 'void' ? null : `cannot convert '${show(s)}' to '${show(d)}'`;
      if (d.base === 'void' || s.base === 'void') return d.base === 'void' ? null : `invalid conversion from 'void*' to '${show(d)}'`;
      if (d.base !== s.base && isClass(d.base) && isClass(s.base) && !I.classes.get(d.base).hasBase && !I.classes.get(s.base).hasBase) return `cannot convert '${show(s)}' to '${show(d)}'`;
      if (d.base !== s.base && ARITH.has(d.base) && ARITH.has(s.base)) return `cannot convert '${show(s)}' to '${show(d)}'`;
      if (s.cnst && !d.cnst && s.ptr === 1 && d.ptr === 1 && d.base !== 'void') return `invalid conversion from '${show(s)}' to '${show(d)}' — the right side points to a const ${s.base}; declare the left side as 'const ${s.base} *' too`;
      return null;
    }
    // d is not a pointer
    if (s.lit === 'null') return null;
    if (ARITH.has(d.base)) {
      if (s.lit === 'str') return `invalid conversion from 'const char*' to '${d.base}'`;
      if (s.ptr > 0) return d.base === 'bool' ? null : `invalid conversion from '${show(s)}' to '${d.base}' — the right side is a pointer (an address), not a value` + (d.base === 'int' || d.base === 'char' || d.base === 'double' ? ` (did you forget ->data?)` : '');
      if (!s.ptr && isClass(s.base) && !I.classes.get(s.base).hasBase && !I.classes.get(s.base).methods.has('operator ' + d.base)) return `cannot convert '${show(s)}' to '${d.base}'`;
      return null;
    }
    if (d.base === 'string' && s.ptr > 0 && !s.lit && s.base !== 'char') return `could not convert '${show(s)}' to 'string' — the right side is a pointer` + (s.base === 'string' ? '; drop the & (or use *)' : '');
    if (isClass(d.base)) {
      const c = I.classes.get(d.base);
      if (c.hasBase) return null;
      const oneArgCtor = (c.methods.get(d.base) || []).some(f => f.params.length >= 1 && f.params.slice(1).every(p => p.def));
      if (s.ptr > 0 && !(s.base === d.base) && !oneArgCtor) return `conversion from '${show(s)}' to non-scalar type '${show(d)}' requested`;
      if (s.ptr > 0 && s.base === d.base) return `conversion from '${show(s)}' to non-scalar type '${show(d)}' requested — the right side is a pointer; use *${'p'} to get the object, or make the left side a pointer`;
      if (s.lit === 'str' && !oneArgCtor) return `conversion from 'const char*' to non-scalar type '${show(d)}' requested`;
      return null;
    }
    return null;
  }
  // ------------------------------------------------------------
  function checkFunc(f, cls, file) {
    if (!f.body) return;
    const fo = f.friendOf ? I.classes.get(f.friendOf) : null;
    const ctx = { f, cls, file, scopes: [new Map()], tparams: [].concat(cls && cls.tparams || [], f.tparams || [], fo && fo.tparams || []), friendOf: f.friendOf };
    const selfT = cls ? T(cls.name, 0, (cls.tparams || []).map(n => T(n))) : null;
    ctx.selfT = selfT;
    for (const p of f.params || []) if (p.name) ctx.scopes[0].set(p.name, varT(p.type, ctx, f.line));
    for (const p of f.params || []) checkTypeName(p.type, ctx, f.line);
    if (f.init) for (const m of f.init) for (const a of m.args) {
      const at = expr(a, ctx);
      const fld = cls && cls.fields.find(x => x.name === m.name);
      if (fld && m.args.length === 1 && !fld.arr) { const e = compat(subst(fld.type, cls, selfT && selfT.args), at, ctx); if (e) fail(`in the initializer of '${m.name}': ${e}`, f.line, file); }
    }
    stmt(f.body, ctx);
  }
  function varT(t, ctx) { return t ? Object.assign({}, resolve(t), { ref: false }) : U; }
  // writing through a const pointer / const object / a member inside a const member function
  function readOnly(l, ctx, line, what) {
    if (!l) return;
    if (l.k === 'id') {
      const r = lookup(l.name, ctx);
      if (r && r.field && ctx.f.isConst && !ctx.f.isCtor) fail(`${what} of member '${ctx.cls.name}::${l.name}' in read-only object — '${ctx.f.name}' is a const member function, it cannot change the object's members`, line, ctx.file);
      return;
    }
    if (l.k === 'mem') {
      if (l.e.k === 'this' && ctx.f.isConst && !ctx.f.isCtor) fail(`${what} of member '${ctx.cls.name}::${l.name}' in read-only object — '${ctx.f.name}' is a const member function`, line, ctx.file);
      let bt; try { bt = expr(l.e, ctx); } catch (x) { return; }
      if (bt && !bt.lit && bt.cnst && I.classes.has(bt.base) && ((l.arrow && bt.ptr === 1) || (!l.arrow && !bt.ptr)))
        fail(`${what} of member '${bt.base}::${l.name}' in read-only object — '${exprStr(l.e)}' is ${l.arrow ? 'a pointer to a const ' + bt.base : 'a const ' + bt.base}; you cannot change it through it`, line, ctx.file);
    }
  }
  function lookup(name, ctx) {
    for (let i = ctx.scopes.length - 1; i >= 0; i--) if (ctx.scopes[i].has(name)) return { t: ctx.scopes[i].get(name), local: true };
    if (ctx.cls) { const fld = ctx.cls.fields.find(x => x.name === name); if (fld) return { t: fieldT(fld, ctx.cls, ctx.selfT.args), field: true }; }
    if (I.globals.has(name)) return { t: U };
    return null;
  }
  function fieldT(fld, cls, args) { let t = subst(fld.type, cls, args); if (t && fld.arr) t = Object.assign({}, t, { ptr: (t.ptr || 0) + fld.arr.length, isArr: true }); return t; }
  // a class template used without <...> (only allowed inside that class as the injected name)
  function checkTypeName(t, ctx, line) {
    if (!t) return;
    const c = I.classes.get(t.base);
    if (c && c.tparams && c.tparams.length && !t.args && !(ctx.cls && ctx.cls.name === c.name) && ctx.friendOf !== c.name)
      fail(`missing template arguments: '${t.base}' is a class template — write ${t.base}<${c.tparams.join(', ')}>` + (ctx.tparams.length ? '' : ' (with the real type, e.g. ' + t.base + '<int>)'), line, ctx.file);
    if (t.args) for (const a of t.args) checkTypeName(a, ctx, line);
  }
  function stmt(s, ctx) {
    if (!s) return;
    switch (s.k) {
      case 'block': ctx.scopes.push(new Map()); for (const x of s.body) stmt(x, ctx); ctx.scopes.pop(); return;
      case 'decl':
        for (const d of s.decls) {
          checkTypeName(d.type, ctx, d.line || s.line);
          let vt = varT(d.type, ctx);
          if (vt && d.arr) vt = Object.assign({}, vt, { ptr: vt.ptr + d.arr.length, isArr: true });
          if (d.init) { const it = expr(d.init, ctx); if (!d.arr && !(d.type && d.type.starTrap)) { const e = compat(d.type && d.type.ref ? Object.assign({}, d.type, { ref: false }) : d.type, it, ctx); if (e) fail(e, d.line || s.line, ctx.file); } }
          if (d.ctorArgs) { const ats = d.ctorArgs.map(a => expr(a, ctx)); if (d.type && !d.type.ptr) ctorCheck(d.type, ats, ctx, d.line || s.line); }
          if (d.brace) d.brace.forEach(a => expr(a, ctx));
          if (d.arr) d.arr.forEach(a => a && expr(a, ctx));
          ctx.scopes[ctx.scopes.length - 1].set(d.name, vt);
        }
        return;
      case 'expr': expr(s.e, ctx); return;
      case 'if': expr(s.c, ctx); stmt(s.t, ctx); stmt(s.f, ctx); return;
      case 'while': expr(s.c, ctx); stmt(s.body, ctx); return;
      case 'do': stmt(s.body, ctx); expr(s.c, ctx); return;
      case 'for': ctx.scopes.push(new Map()); if (s.init) stmt(s.init.k ? s.init : { k: 'expr', e: s.init }, ctx); if (s.c) expr(s.c, ctx); if (s.inc) expr(s.inc, ctx); stmt(s.body, ctx); ctx.scopes.pop(); return;
      case 'ret': {
        const rt = s.e ? expr(s.e, ctx) : U;
        const f = ctx.f;
        if (s.e && f.ret && !f.isCtor && !f.isDtor && f.ret.base === 'void' && !f.ret.ptr && s.e.k !== 'call')
          fail(`return-statement with a value, in function returning 'void'` + (s.e.line > s.line ? ` — did you forget the ';' after 'return'? The next line became part of the return.` : ''), s.line, ctx.file);
        if (s.e && f.ret && !f.isCtor && !f.isDtor && !(f.ret.base === 'void' && !f.ret.ptr)) {
          const d = Object.assign({}, f.ret, { ref: false });
          const e = compat(cls_subst(d, ctx), rt, ctx); if (e) fail(`in return: ${e}`, s.line, ctx.file);
        }
        return;
      }
      case 'throw': if (s.e) expr(s.e, ctx); return;
      case 'try': stmt(s.body, ctx); for (const c of s.catches) { ctx.scopes.push(new Map()); if (c.name) ctx.scopes[ctx.scopes.length - 1].set(c.name, U); stmt(c.body, ctx); ctx.scopes.pop(); } return;
      case 'switch': expr(s.e, ctx); ctx.scopes.push(new Map()); for (const c of s.cases) for (const x of c.body) stmt(x, ctx); ctx.scopes.pop(); return;
      default: return;
    }
  }
  const cls_subst = (t, ctx) => ctx.cls ? subst(t, ctx.cls, ctx.selfT.args) : resolve(t);
  // which member functions can be called with n arguments?
  const arityOk = (f, n) => n <= (f.params || []).length && n >= (f.params || []).filter(p => !p.def).length;
  function ctorCheck(t, ats, ctx, line) {
    const c = I.classes.get(t.base); if (!c || c.hasBase) return;
    const ctors = (c.methods.get(t.base) || []).filter(f => f.isCtor);
    const n = ats.length;
    if (!ctors.length) { if (n === 0 || (n === 1 && ats[0] && ats[0].base === t.base && !ats[0].ptr)) return; fail(`no matching constructor for '${t.base}(${ats.map(show).join(', ')})' — ${t.base} has no constructor that takes ${n} argument${n === 1 ? '' : 's'}`, line, ctx.file); }
    if (n === 1 && ats[0] && ats[0].base === t.base && !ats[0].ptr) return;           // implicit copy constructor
    const ok = ctors.filter(f => arityOk(f, n));
    if (!ok.length) fail(`no matching constructor for '${show(t)}(${ats.map(show).join(', ')})' — the constructors are: ${ctors.map(f => t.base + '(' + f.params.map(p => show(p.type) + (p.name ? ' ' + p.name : '') + (p.def ? ' = …' : '')).join(', ') + ')').join(', ')}`, line, ctx.file);
    if (ok.length === 1) argsCheck(ok[0], ats, ctx, line, c, t.args);
  }
  function argsCheck(f, ats, ctx, line, cls, args) {
    f.params.forEach((p, i) => {
      if (i >= ats.length) return;
      let pt = cls ? subst(p.type, cls, args) : resolve(p.type);
      pt = Object.assign({}, pt, { ref: false });
      if (p.type.ref && !p.type.cnst && ats[i] && ats[i].lit) fail(`cannot bind a non-const reference parameter '${p.name || ''}' to a literal`, line, ctx.file);
      const e = compat(pt, ats[i], ctx); if (e) fail(`argument ${i + 1} of ${f.name}(): ${e}`, line, ctx.file);
    });
  }
  function callMethod(cls, recvT, name, ats, ctx, line, isPtrCall) {
    const list = (cls.methods.get(name) || []).filter(f => !f.isCtor);
    if (!list.length) {
      if (cls.hasBase) return U;
      if (cls.fields.some(x => x.name === name)) fail(`'${name}' is a data member of ${cls.name}, not a function — remove the ()`, line, ctx.file);
      fail(`'${cls.name}' has no member function named '${name}'`, line, ctx.file);
    }
    const ok = list.filter(f => arityOk(f, ats.length));
    if (!ok.length) fail(`no matching function for call to '${cls.name}::${name}' with ${ats.length} argument${ats.length === 1 ? '' : 's'} — it takes ${[...new Set(list.map(f => f.params.length))].join(' or ')}`, line, ctx.file);
    if (ok.length === 1) { argsCheck(ok[0], ats, ctx, line, cls, recvT && recvT.args); const r = ok[0].ret; return r ? Object.assign({}, subst(Object.assign({}, r, { ref: false }), cls, recvT && recvT.args), { rvalue: !r.ref }) : U; }
    return U;
  }
  function memberOf(t, name, arrow, ctx, line, srcE) {
    if (!t) return { t: U };
    t = resolve(t);
    if (t.lit) fail(`request for member '${name}' in a literal`, line, ctx.file);
    const base = t.base;
    const cls = I.classes.get(base);
    if (!cls && !isAdt(base)) return { t: U };
    if (arrow && t.ptr === 0) fail(`'${exprStr(srcE)}' is an object (${show(t)}), not a pointer — use '.' instead of '->': ${exprStr(srcE)}.${name}`, line, ctx.file);
    if (!arrow && t.ptr === 1) fail(`'${exprStr(srcE)}' is a pointer (${show(t)}) — use '->' instead of '.': ${exprStr(srcE)}->${name}`, line, ctx.file);
    if (t.ptr > 1 || (arrow && t.ptr !== 1)) return { t: U };
    if (!cls) return { adt: base, recv: t };
    const fld = cls.fields.find(x => x.name === name);
    if (fld) return { t: fieldT(fld, cls, t.args), field: fld };
    if (cls.methods.has(name)) return { method: cls, recv: t };
    if (cls.hasBase) return { t: U };
    fail(`'${show(Object.assign({}, t, { ptr: 0 }))}' has no member named '${name}'`, line, ctx.file);
  }
  const lit = (k, v) => ({ lit: k, v, base: k === 'num' ? 'int' : k === 'bool' ? 'bool' : k === 'chr' ? 'char' : k === 'dbl' ? 'double' : null, ptr: 0 });
  function expr(e, ctx) {
    if (!e) return U;
    switch (e.k) {
      case 'num': return e.dbl ? Object.assign(lit('dbl', e.v), { base: 'double' }) : lit('num', e.v);
      case 'bool': return lit('bool', e.v);
      case 'chr': return lit('chr', e.v);
      case 'str': return { lit: 'str', base: 'char', ptr: 1 };
      case 'null': return e.src === 'NULL' ? { lit: 'null', base: null, ptr: 0 } : { lit: 'null', base: null, ptr: 0 };
      case 'this': return ctx.selfT ? Object.assign({}, ctx.selfT, { ptr: 1 }) : U;
      case 'id': { const r = lookup(e.name, ctx); return r ? r.t : U; }
      case 'mem': {
        const bt = expr(e.e, ctx);
        const m = memberOf(bt, e.name, e.arrow, ctx, e.line, e.e);
        if (m.method || m.adt) fail(`'${exprStr(e)}' is a member FUNCTION — did you forget the ()? Write ${exprStr(e)}()`, e.line, ctx.file);
        return m.t ? Object.assign({}, m.t, m.field && /^(data|item|element|value|val|info|key)$/.test(e.name) && ARITH.has(m.t.base) && !m.t.ptr ? { fromData: e.name } : {}) : U;
      }
      case 'call': {
        const ats = e.args.map(a => expr(a, ctx));
        if (e.f.k === 'mem') {
          const bt = expr(e.f.e, ctx);
          const m = memberOf(bt, e.f.name, e.f.arrow, ctx, e.line, e.f.e);
          if (m.method) return callMethod(m.method, m.recv, e.f.name, ats, ctx, e.line);
          if (m.adt) {
            const sig = ADT[m.adt][e.f.name];
            if (!sig) return U;                         // the runtime reports unknown ADT members with a tailored message
            if (ats.length !== sig[0]) fail(`no matching function for call to '${m.adt}<${m.recv.args ? m.recv.args.map(show).join(', ') : 'T'}>::${e.f.name}' with ${ats.length} argument${ats.length === 1 ? '' : 's'} — ${e.f.name}() takes ${sig[0]}`, e.line, ctx.file);
            const et = m.recv.args && m.recv.args[0] ? resolve(m.recv.args[0]) : U;
            if (sig[2] && et) { const er = compat(et, ats[0], ctx); if (er) fail(`argument of ${e.f.name}(): ${er}`, e.line, ctx.file); }
            return sig[1] === 'T' ? (et && Object.assign({}, et, { rvalue: true })) : sig[1] === 'bool' ? Object.assign(T('bool'), { rvalue: true }) : U;
          }
          return U;
        }
        if (e.f.k === 'id') {
          const nm = e.f.name;
          if (lookup(nm, ctx) && lookup(nm, ctx).local) return U;
          if (ctx.cls && ctx.cls.methods.has(nm) && !(ctx.cls.methods.get(nm) || []).every(f => f.isCtor)) {
            if (ctx.f.isConst && !ctx.f.isCtor) {
              const cand = (ctx.cls.methods.get(nm) || []).filter(f => !f.isCtor && arityOk(f, ats.length));
              if (cand.length && cand.every(f => !f.isConst && !f.isStatic)) fail(`passing 'const ${ctx.cls.name}' as 'this' argument discards qualifiers — '${ctx.f.name}' is a const member function, so it can only call const member functions, and '${nm}' is not const`, e.line, ctx.file);
            }
            return callMethod(ctx.cls, ctx.selfT, nm, ats, ctx, e.line);
          }
          const fl = FREE.get(nm);
          if (fl && fl.length) {
            const ok = fl.filter(f => arityOk(f, ats.length));
            if (!ok.length) fail(`no matching function for call to '${nm}' with ${ats.length} argument${ats.length === 1 ? '' : 's'} — ${nm}() takes ${[...new Set(fl.map(f => f.params.length))].join(' or ')}`, e.line, ctx.file);
            if (ok.length === 1 && !ok[0].tparams) { argsCheck(ok[0], ats, ctx, e.line); return ok[0].ret ? resolve(Object.assign({}, ok[0].ret, { ref: false })) : U; }
          }
          return U;
        }
        expr(e.f, ctx); return U;
      }
      case 'new': {
        const t = e.type;
        checkTypeName(t, ctx, e.line);
        if (e.arr) { expr(e.arr, ctx); if (e.init) e.init.forEach(a => expr(a, ctx)); return Object.assign({}, resolve(t), { ptr: (t.ptr || 0) + 1 }); }
        const ats = (e.args || e.brace || []).map(a => expr(a, ctx));
        if (!t.ptr && !e.brace) ctorCheck(t, ats, ctx, e.line);
        if (!t.ptr && e.brace && I.classes.has(t.base) && (I.classes.get(t.base).methods.get(t.base) || []).some(f => f.isCtor)) ctorCheck(t, ats, ctx, e.line);
        return Object.assign({}, resolve(t), { ptr: (t.ptr || 0) + 1 });
      }
      case 'delete': {
        const t = expr(e.e, ctx);
        if (t && !t.lit && !t.ptr && (ARITH.has(t.base) || isClass(t.base) || isAdt(t.base) || tparamOf(ctx, t.base))) fail(`type '${show(t)}' argument given to 'delete', expected pointer — delete takes the pointer itself: delete ${exprStr(e.e).replace(/^\*/, '')};`, e.line, ctx.file);
        if (t && t.lit === 'str') fail(`cannot delete a string literal`, e.line, ctx.file);
        return T('void');
      }
      case 'deref': {
        const t = expr(e.e, ctx);
        if (!t) return U;
        if (t.ptr > 0) return Object.assign({}, t, { ptr: t.ptr - 1, isArr: false, lit: undefined });
        if (t.lit === 'str') return T('char');
        if (t.lit === 'null') fail(`invalid type argument of unary '*' — you cannot dereference NULL / nullptr`, e.line, ctx.file);
        if (ARITH.has(t.base) || t.base === 'string' || isAdt(t.base) || tparamOf(ctx, t.base) || (isClass(t.base) && !I.classes.get(t.base).methods.has('operator*') && !I.classes.get(t.base).hasBase))
          fail(`invalid type argument of unary '*' (have '${show(t)}') — '${exprStr(e.e)}' is not a pointer`, e.line, ctx.file);
        return U;
      }
      case 'addr': {
        if (['num', 'bool', 'chr', 'null', 'str'].includes(e.e.k)) fail(`lvalue required as unary '&' operand — you cannot take the address of a literal`, e.line, ctx.file);
        if (['bin', 'tern', 'un', 'post'].includes(e.e.k)) fail(`lvalue required as unary '&' operand — ${exprStr(e.e)} is a computed value, it has no address`, e.line, ctx.file);
        const t = expr(e.e, ctx);
        if (t && t.rvalue && e.e.k === 'call') fail(`lvalue required as unary '&' operand — ${exprStr(e.e)} returns a temporary value, it has no address`, e.line, ctx.file);
        return t ? Object.assign({}, t, { ptr: (t.ptr || 0) + 1, lit: undefined, isArr: false, rvalue: false }) : U;
      }
      case 'idx': {
        const t = expr(e.e, ctx), it = expr(e.i, ctx);
        if (it && it.ptr > 0 && !it.lit && t && t.ptr > 0) fail(`invalid types for array subscript — the index '${exprStr(e.i)}' is a pointer (${show(it)}), not an int`, e.line, ctx.file);
        if (!t) return U;
        if (t.ptr > 0) return Object.assign({}, t, { ptr: t.ptr - 1, isArr: false, lit: undefined });
        if (t.lit === 'str') return T('char');
        if (ARITH.has(t.base)) fail(`invalid types for array subscript — '${exprStr(e.e)}' is a ${show(t)}, not an array or pointer`, e.line, ctx.file);
        return U;
      }
      case 'assign': {
        readOnly(e.l, ctx, e.line, 'assignment');
        const lt = expr(e.l, ctx), rt = e.r && e.r.k === 'brace' ? (e.r.args.forEach(a => expr(a, ctx)), U) : expr(e.r, ctx);
        if (['num', 'bool', 'chr', 'null', 'str'].includes(e.l.k)) fail(`lvalue required as left operand of assignment`, e.line, ctx.file);
        if (e.l.k === 'this') fail(`'this' cannot be assigned`, e.line, ctx.file);
        if (e.op === '=' && lt && !(lt.isArr && lt.ptr)) { const er = compat(lt, rt, ctx); if (er) fail(er, e.line, ctx.file); }
        if ((e.op === '+=' || e.op === '-=') && lt && lt.ptr > 0 && rt && rt.ptr > 0) fail(`invalid operands: cannot add/subtract two pointers with ${e.op}`, e.line, ctx.file);
        return lt;
      }
      case 'bin': {
        const a = expr(e.l, ctx), b = expr(e.r, ctx);
        if (['==', '!=', '<', '>', '<=', '>='].includes(e.op)) {
          if (a && b) {
            const pa = a.ptr > 0 && !a.lit, pb = b.ptr > 0 && !b.lit;
            const intLike = x => x && !x.ptr && (x.lit === 'num' ? x.v !== 0 : ARITH.has(x.base) && x.lit !== 'null' && !(x.lit === 'num' && x.v === 0));
            if ((pa && intLike(b) && !(b.lit === 'num' && b.v === 0)) || (pb && intLike(a) && !(a.lit === 'num' && a.v === 0)))
              fail(`comparison between pointer and integer ('${show(pa ? a : b)}' and '${show(pa ? b : a)}') — compare a pointer with another pointer or NULL, or compare ->data with a value`, e.line, ctx.file);
            if (['<', '>', '<=', '>='].includes(e.op) && ((pa && b.lit === 'num') || (pb && a.lit === 'num'))) fail(`ordered comparison of pointer with integer ('${show(pa ? a : b)}') — '${exprStr(pa ? e.l : e.r)}' is an address, not a number`, e.line, ctx.file);
            const objA = a && !a.ptr && !a.lit && isClass(a.base), objB = b && !b.ptr && !b.lit && isClass(b.base);
            if ((pa && objB && b.base === a.base) || (pb && objA && a.base === b.base)) fail(`no match for 'operator${e.op}' (comparing '${show(a)}' with '${show(b)}') — one side is a pointer, the other an object`, e.line, ctx.file);
            if ((objA && (b.lit === 'null')) || (objB && a.lit === 'null')) fail(`no match for 'operator${e.op}' — '${exprStr(objA ? e.l : e.r)}' is an object, it can never be NULL (only pointers can)`, e.line, ctx.file);
          }
          return T('bool');
        }
        if (e.op === '&&' || e.op === '||') return T('bool');
        const isP = x => x && x.ptr > 0 && !x.lit;
        if (['*', '/', '%'].includes(e.op) && (isP(a) || isP(b))) fail(`invalid operands to binary '${e.op}' — '${exprStr(isP(a) ? e.l : e.r)}' is a pointer (${show(isP(a) ? a : b)})`, e.line, ctx.file);
        if (e.op === '+' && isP(a) && isP(b)) fail(`invalid operands to binary '+' — you cannot add two pointers`, e.line, ctx.file);
        if ((e.op === '+' || e.op === '-') && a && a.ptr > 0 && !a.lit) return e.op === '-' && b && b.ptr > 0 ? T('int') : a;
        return a && b && !a.ptr && !b.ptr && ARITH.has(a.base) && ARITH.has(b.base) ? T(a.base === 'double' || b.base === 'double' ? 'double' : 'int') : U;
      }
      case 'un': { const t = expr(e.e, ctx); return e.op === '!' ? T('bool') : t && !t.ptr && ARITH.has(t.base) ? T(t.base === 'double' ? 'double' : 'int') : U; }
      case 'pre': case 'post': { readOnly(e.e, ctx, e.line, e.op === '--' ? 'decrement' : 'increment'); const t = expr(e.e, ctx); return t && t.lit ? U : t; }
      case 'tern': { expr(e.c, ctx); const a = expr(e.a, ctx), b = expr(e.b, ctx); return a && !a.lit ? a : b && !b.lit ? b : a && b && a.lit === b.lit ? a : U; }
      case 'cast': expr(e.e, ctx); return resolve(e.type);
      case 'ctor': { const ats = e.args.map(a => expr(a, ctx)); checkTypeName(e.type, ctx, e.line); if (!e.brace && I.classes.has(e.type.base)) ctorCheck(e.type, ats, ctx, e.line); return resolve(e.type); }
      case 'comma': expr(e.l, ctx); return expr(e.r, ctx);
      default: return U;
    }
  }
  // ------------------------------------------------------------
  const seen = new Set();
  const jobs = [];
  for (const { prog, file } of I.progs || []) {
    if (!I.userFiles.has(file)) continue;
    for (const c of prog.classes) { const cls = I.classes.get(c.name); for (const m of c.methods) if (m.body && !seen.has(m)) { seen.add(m); jobs.push([m, cls, file]); } }
    for (const f of prog.funcs) if (f.body && !seen.has(f)) { seen.add(f); jobs.push([f, f.cls ? I.classes.get(f.cls) : null, file]); }
  }
  jobs.sort((a, b) => (a[0].line || 0) - (b[0].line || 0));
  for (const [f, cls, file] of jobs) checkFunc(f, cls, file);
}
