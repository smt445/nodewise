// ============================================================
//  Auto-Doctor: root-cause diagnosis from a failing test's trace.
//  Every finding is derived from recorded facts (steps, lines, node ids),
//  never guessed. Text uses `backticks` for code; the UI turns them into <code>.
// ============================================================
const DOCTOR = (() => {
  const isN = (meta, r) => !!(r && r.k === 'obj' && meta[r.c] && meta[r.c].node);
  const ptrFields = (meta, c) => (meta[c] ? meta[c].fields.filter(f => f.ptr && f.base === c).map(f => f.n) : []);
  const nextF = (meta, c) => { const p = ptrFields(meta, c); return p.find(n => n !== 'prev') || p[0] || 'next'; };
  const fmt = v => (typeof v === 'string' && v.length === 1 ? `'${v}'` : String(v));
  function dataOf(r) {
    if (!r || !r.f) return null;
    for (const k of ['data', 'item', 'element', 'value', 'val', 'key']) if (r.f[k] && r.f[k].v !== undefined) return fmt(r.f[k].v);
    for (const k in r.f) if (r.f[k] && r.f[k].v !== undefined) return fmt(r.f[k].v);
    return null;
  }
  let DUMMY = new Map();   // node id -> 'the head dummy' (set per diagnosis from container fields)
  const nodeName = r => DUMMY.has(r.id) ? DUMMY.get(r.id) : '#' + r.id + (dataOf(r) !== null ? ' (' + dataOf(r) + ')' : '');
  const NN = r => DUMMY.has(r.id) ? DUMMY.get(r.id) : 'node ' + nodeName(r);
  const cap = t => t[0].toUpperCase() + t.slice(1);
  function findDummies(tr, meta, Q) {
    DUMMY = new Map(); if (!tr || !tr.length) return;
    if (Q && Q.files.some(f => /^(DList|Deque)\.h$/.test(f.name))) {
      // these lists always have a head and a tail dummy: the ends of the prev/next chain
      let k = tr.length - 1; while (k > 0 && !tr[k].recs.some(x => isN(meta, x) && !x.d)) k--;
      for (const r of tr[k].recs) {
        if (!isN(meta, r) || r.d || !ptrFields(meta, r.c).includes('prev')) continue;
        if (r.f.prev && r.f.prev.n) DUMMY.set(r.id, 'the head dummy');
        else if (r.f[nextF(meta, r.c)] && r.f[nextF(meta, r.c)].n) DUMMY.set(r.id, 'the tail dummy');
      }
      return;
    }
    for (const r of tr[tr.length - 1].recs) if (!isN(meta, r) && r.f && /^(DList|Deque|List)$/.test(r.c) || (r.f && Object.keys(r.f).some(k => /dummy/i.test(k)) && !isN(meta, r)))
      for (const k in r.f) if (pid(r.f[k]) && (/dummy/i.test(k) || /^(head|tail)$/.test(k))) DUMMY.set(pid(r.f[k]), `the ${k} dummy`);
  }
  const recMap = s => new Map(s.recs.map(x => [x.id, x]));
  const memberField = (meta, name) => Object.keys(meta).some(c => !meta[c].node && meta[c].fields.some(f => f.n === name && f.ptr));
  const lastLive = (tr, meta) => { let k = tr.length - 1; while (k > 0 && !tr[k].recs.some(x => isN(meta, x) && !x.d)) k--; return k; };
  const userFrame = s => { for (let i = s.frames.length - 1; i >= 0; i--) if (!s.frames[i].test) return { fr: s.frames[i], i }; return null; };
  const pid = v => (v && v.p !== undefined && v.p !== null ? v.p : null);

  function ctxOf(Q, R) {
    const src = (file, line) => {
      let t = R.code && R.code[file];
      if (t === undefined) { const f = Q.files.find(x => x.name === file); t = f ? (f.locked ? f.src : f.starter) : undefined; }
      if (t === undefined || !line) return '';
      return String(t.split('\n')[line - 1] || '').trim().replace(/\s*\/\/.*$/, '');
    };
    const at = (file, line) => { const c = src(file, line); return c ? `line ${line} (\`${c}\`)` : `line ${line}`; };
    return { Q, R, src, at };
  }

  // how is node `id` reachable at step s? -> list of holders
  function holders(s, id, meta) {
    const H = [];
    s.frames.forEach((fr, fi) => { for (const v of fr.vars) if (pid(v.v) === id && !v.ref) H.push({ kind: 'var', name: v.n, fi, fn: fr.fn, test: fr.test }); });
    for (const r of s.recs) { if (r.d || !r.f) continue; for (const k in r.f) if (pid(r.f[k]) === id) H.push({ kind: 'field', rec: r, f: k }); }
    return H;
  }
  function holderName(s, h, meta) {
    if (h.kind === 'var') return `\`${h.name}\``;
    const r = h.rec;
    if (!isN(meta, r)) { const uf = userFrame(s); return uf && uf.fr.self === r.id ? `\`${h.f}\`` : `\`${r.l || '#' + r.id}.${h.f}\``; }
    const uf = userFrame(s);
    if (uf) for (const v of uf.fr.vars) if (pid(v.v) === r.id) return `\`${v.n}->${h.f}\` (${NN(r)}'s ${h.f})`;
    return `${NN(r)}'s \`${h.f}\``;
  }
  function stillHolds(s, h, id) {
    if (h.kind === 'var') { const fr = s.frames[h.fi]; if (!fr || fr.fn !== h.fn) return 'gone'; const v = fr.vars.find(x => x.n === h.name); if (!v) return 'gone'; return pid(v.v) === id ? 'yes' : 'changed'; }
    const r = s.recs.find(x => x.id === h.rec.id); if (!r || r.d) return 'deleted';
    return pid(r.f[h.f]) === id ? 'yes' : 'changed';
  }

  // nodes reachable following every pointer EXCEPT prev (what a forward walk / the destructor can reach)
  function fwdReach(s, meta) {
    const recs = recMap(s), seen = new Set(), st = [];
    for (const fr of s.frames) for (const v of fr.vars) { if (pid(v.v)) st.push(pid(v.v)); if (v.v && v.v.r !== undefined) st.push(v.v.r); }
    for (const r of s.recs) if (!r.h && !r.d && r.k === 'obj') st.push(r.id);
    while (st.length) { const id = st.pop(); if (seen.has(id)) continue; const r = recs.get(id); if (!r || r.d) continue; seen.add(id); if (r.f) for (const k in r.f) if (k !== 'prev' && pid(r.f[k])) st.push(pid(r.f[k])); }
    return seen;
  }
  function droppedForward(C, r, id) {
    const tr = r.trace, meta = r.meta || {};
    let prevIn = null;
    for (let i = 0; i < tr.length; i++) {
      const x = tr[i].recs.find(y => y.id === id); if (!x) { prevIn = null; continue; }
      const inF = fwdReach(tr[i], meta).has(id);
      if (prevIn === true && !inF && tr[i].line) {
        let back = false; for (let j = i; j < tr.length; j++) { if (fwdReach(tr[j], meta).has(id)) { back = true; break; } const y = tr[j].recs.find(z => z.id === id); if (!y || y.d) break; }
        if (!back && tr[i].retFrom) return { text: `🔍 Leak: when the function returned, ${NN(x)} was not in the forward (\`next\`) chain — no node's \`next\` points to it, only a \`prev\` does. Walking forward (and the destructor) never finds it. Set the \`next\` of the node before it.`, file: tr[i].file, line: tr[i].line, step: i };
        if (!back) return { text: `🔍 Leak: at ${C.at(tr[i].file, tr[i].line)}, ${NN(x)} dropped out of the forward (\`next\`) chain — after this only a \`prev\` pointer still reached it, so walking forward (and the destructor) never finds it again. When you relink, every node must stay in the \`next\` chain or be deleted.`, file: tr[i].file, line: tr[i].line, step: i };
      }
      prevIn = inF;
    }
    return null;
  }

  // ---------- leak: the step that lost the first leaked node ----------
  function leakCause(C, r) {
    const tr = r.trace, meta = r.meta || {}, ids = new Set(r.leakIds || []);
    if (!ids.size || !tr || tr.length < 2) return null;
    let best = null;
    for (const id of ids) {
      let k = -1;
      for (let i = tr.length - 1; i >= 0; i--) {
        const x = tr[i].recs.find(y => y.id === id);
        if (!x) { if (k >= 0) break; continue; }
        if (x.lost) k = i; else if (k >= 0) break;
      }
      if (k > 0 && (!best || k < best.k)) best = { k, id };
    }
    if (!best) return null;
    // several nodes can be lost in the same step (a whole chain): explain the one whose own pointer went away
    const sameK = [...ids].filter(id => { const x = tr[best.k].recs.find(y => y.id === id), p = tr[best.k - 1].recs.find(y => y.id === id); return x && x.lost && !(p && p.lost); });
    for (const id of sameK) { const H = holders(tr[best.k - 1], id, meta).filter(h => !(h.kind === 'var' && h.test)); if (H.some(h => stillHolds(tr[best.k], h, id) !== 'yes' && !(h.kind === 'field' && sameK.includes(h.rec.id)))) { best.id = id; break; } }
    const { k, id } = best, s = tr[k], prev = tr[k - 1];
    const x = s.recs.find(y => y.id === id);
    const lostNow = s.recs.filter(y => y.lost && ids.has(y.id) && y.id !== id && !(prev.recs.find(z => z.id === y.id) || {}).lost);
    const more = lostNow.length ? ` (and the ${lostNow.length} node${lostNow.length > 1 ? 's' : ''} behind it)` : '';
    const H = holders(prev, id, meta).filter(h => !(h.kind === 'var' && h.test));
    if (ptrFields(meta, x.c).includes('prev') && (!s.line || H.every(h => h.kind === 'field' && h.f === 'prev'))) { const d = droppedForward(C, r, id); if (d) return d; }
    const where = s.line ? C.at(s.file, s.line) : 'the end of the program';
    let text;
    if (!prev.recs.find(y => y.id === id)) text = `${where[0].toUpperCase() + where.slice(1)} created ${NN(x)} with \`new\`, but nothing keeps a pointer to it.`;
    else {
      const gone = H.map(h => ({ h, st: stillHolds(s, h, id) })).filter(e => e.st !== 'yes');
      const e = gone[0];
      if (!e) text = `At ${where}, ${NN(x)}${more} lost its last pointer.`;
      else if (e.st === 'gone') text = `When \`${e.h.fn.replace(/ \(.*\)$/, '')}\` returned, its local ${holderName(prev, e.h, meta)} was the last pointer to ${NN(x)}${more} — it was neither deleted nor stored anywhere. Did you forget to store it (e.g. in \`front\`/\`head\`) or to delete it?`;
      else if ((e.st === 'deleted' || e.st === 'gone') && e.h.kind === 'field' && !isN(meta, e.h.rec)) {
        const dl = (() => { for (const fn in (C.R.code || {})) { const L = C.R.code[fn].split('\n'); const i = L.findIndex(l => new RegExp('::~' + e.h.rec.c + '\\s*\\(').test(l)); if (i >= 0) return { file: fn, line: i + 1 }; } return null; })();
        return { text: `🔍 Leak: when the \`${e.h.rec.c}\` object${e.h.rec.l ? ` \`${e.h.rec.l}\`` : ''} was destroyed, its \`${e.h.f}\` was the last pointer to ${NN(x)}${more} — so the destructor did not delete the nodes. \`~${e.h.rec.c}()\` must walk the list and \`delete\` every node (or call \`Clear()\`).`, file: dl && dl.file, line: dl && dl.line, step: k };
      }
      else if (e.st === 'deleted') text = `At ${where}, deleting ${NN(e.h.rec)} also threw away its \`${e.h.f}\`, which was the last pointer to ${NN(x)}${more}.`;
      else text = `At ${where}, ${holderName(prev, e.h, meta)} was overwritten. It was the last pointer to ${NN(x)}${more}, and nothing deletes or relinks ${lostNow.length ? 'them' : 'it'} afterwards.`;
    }
    const tip = ' If the node should be removed: save it first (`victim = …`) and `delete` it. If it should stay: link it somewhere before overwriting the pointer.';
    return { text: '🔍 Leak: ' + text + (ids.size > 1 + lostNow.length ? ` (${ids.size} nodes leak in total.)` : '') + tip, file: s.file, line: s.line, step: k };
  }

  // ---------- cycles ----------
  function findCycle(s, meta) {
    const recs = recMap(s), roots = [];
    for (const r of s.recs) if (!r.d && r.f && !isN(meta, r)) for (const k in r.f) if (pid(r.f[k])) roots.push(pid(r.f[k]));
    for (const fr of s.frames) for (const v of fr.vars) if (pid(v.v)) roots.push(pid(v.v));
    for (const rid of roots) {
      const r0 = recs.get(rid); if (!isN(meta, r0)) continue;
      const nf = nextF(meta, r0.c), seen = []; let id = rid, prevId = null;
      while (id) {
        if (seen.includes(id)) return { from: prevId, to: id, f: nf, chain: seen.slice(seen.indexOf(id)) };
        seen.push(id); const rr = recs.get(id); if (!rr || rr.d || !rr.f) break;
        prevId = id; id = pid(rr.f[nf]);
      }
    }
    return null;
  }
  function cycleCause(C, r) {
    const tr = r.trace, meta = r.meta || {}; if (!tr || !tr.length) return null;
    if (C.Q.circular) return null;
    const last = tr[tr.length - 1], cyc = findCycle(last, meta); if (!cyc) return null;
    // every edge of the ring: when was it set? The one set LAST closed the loop.
    const ring = cyc.chain, setAt = (from, to) => { for (let i = tr.length - 1; i > 0; i--) { const a = tr[i].recs.find(y => y.id === from), b = tr[i - 1].recs.find(y => y.id === from); if (a && pid(a.f[cyc.f]) === to && (!b || pid(b.f[cyc.f]) !== to)) return i; } return -1; };
    let k = -1;
    for (let j = 0; j < ring.length; j++) { const from = ring[j], to = ring[(j + 1) % ring.length]; const i = setAt(from, to); if (i > k) { k = i; cyc.from = from; cyc.to = to; } }
    const recs = recMap(last), A = recs.get(cyc.from), B = recs.get(cyc.to);
    const order = []; { let id = cyc.to; do { order.push(id); const rr = recs.get(id); id = pid(rr.f[cyc.f]); } while (id && id !== cyc.to && order.length < 50); }
    const ringTxt = order.map(id => recs.get(id)).map(x => dataOf(x) !== null ? dataOf(x) : '#' + x.id).join(' → ') + ' → ' + (dataOf(B) !== null ? dataOf(B) : '#' + B.id) + ' → …';
    const self = cyc.from === cyc.to;
    const where = k > 0 ? C.at(tr[k].file, tr[k].line) : 'some line';
    const text = `🔁 Cycle: ${where[0].toUpperCase() + where.slice(1)} made ${NN(A)}'s \`${cyc.f}\` point ${self ? 'to itself' : `back to ${NN(B)}, which comes earlier in the same chain`}. The chain is now a loop (${ringTxt}), so any walk along \`${cyc.f}\` — your loop, print, or the destructor — never reaches NULL.`;
    return { text, file: k > 0 ? tr[k].file : null, line: k > 0 ? tr[k].line : null, step: k > 0 ? k : tr.length - 1 };
  }

  // ---------- infinite loop that is not a cycle: which variable stalls ----------
  function stallCause(C, r) {
    const tr = r.trace; if (!tr || tr.length < 20) return null;
    const end = tr.length - 1, errS = tr[end];
    const uf = userFrame(errS); if (!uf) return null;
    const fn = uf.fr.fn;
    const win = []; for (let i = end - 1; i >= 0 && win.length < 300; i--) { const u = userFrame(tr[i]); if (!u || u.fr.fn !== fn) break; win.push(i); }
    if (win.length < 20) return null;
    win.reverse();
    const first = userFrame(tr[win[0]]).fr, lastF = userFrame(tr[win[win.length - 1]]).fr;
    const lines = [...new Set(win.map(i => tr[i].line))].sort((a, b) => a - b);
    const recs = recMap(tr[win[win.length - 1]]);
    const stuck = [], moving = [];
    for (const v of lastF.vars) {
      const a = first.vars.find(x => x.n === v.n); if (!a) continue;
      const same = JSON.stringify(a.v) === JSON.stringify(v.v) && win.every(i => { const fv = userFrame(tr[i]).fr.vars.find(x => x.n === v.n); return fv && JSON.stringify(fv.v) === JSON.stringify(v.v); });
      if (v.ptr && same) stuck.push(v.n + (pid(v.v) && recs.get(pid(v.v)) ? ' stayed on node ' + nodeName(recs.get(pid(v.v))) : pid(v.v) === null && v.v && v.v.n ? ' stayed NULL' : ' never changed'));
      else if (!same) moving.push(v.n);
    }
    const file = tr[end].file;
    let loopLine = lines.find(l => /\b(while|for)\s*\(/.test(C.src(file, l))) || (r.crash && r.crash.file === file ? r.crash.line : lines[0]);
    const ltxt = C.src(file, loopLine);
    let cond = null; { const m = /\b(while|for)\s*\(/.exec(ltxt); if (m) { let d = 1, i = m.index + m[0].length, st = i; while (i < ltxt.length && d) { if (ltxt[i] === '(') d++; else if (ltxt[i] === ')') d--; i++; } cond = ltxt.slice(st, i - 1); if (m[1] === 'for') { const parts = cond.split(';'); cond = (parts[1] || '').trim() || null; } } }
    const nodesA = tr[win[0]].recs.filter(x => isN(r.meta || {}, x) && !x.d).length, nodesB = tr[win[win.length - 1]].recs.filter(x => isN(r.meta || {}, x) && !x.d).length;
    let text = `⏳ Infinite loop: the loop at ${C.at(file, loopLine)} never ends. In its last iterations only line${lines.length > 1 ? 's' : ''} ${lines.join(', ')} ran`;
    if (nodesB > nodesA + 3) return { text: text + `, and every iteration creates a new node (${nodesB - nodesA} more during those iterations). The walker then steps onto the node it just added, so it never reaches the end. After inserting, move past the new node (e.g. two steps instead of one).`, file, line: loopLine, step: win[0] };
    if (stuck.length) text += `, and \`${stuck[0].split(' ')[0]}\`${stuck[0].slice(stuck[0].indexOf(' '))} the whole time${stuck.length > 1 ? ` (also: ${stuck.slice(1).map(s => '`' + s.split(' ')[0] + '`').join(', ')})` : ''}. Nothing in those lines moves it — is the advance step (e.g. \`p = p->next;\`) missing, or inside a branch that never runs?`;
    else if (cond) text += `; the condition \`${cond}\` never became false${moving.length ? ` (only ${moving.map(m => '`' + m + '`').join(', ')} changed)` : ''}.` + (C.Q.support === 'adt' ? ' With a Stack/Queue this usually means every iteration puts back as much as it takes out — use a sentinel or a count.' : '');
    else text += '.';
    return { text, file, line: loopLine, step: win[0] };
  }

  function recursionCause(C, r) {
    const tr = r.trace; if (!tr || !tr.length) return null;
    const s = tr[tr.length - 1]; const fr = s.frames.filter(f => !f.test);
    if (fr.length < 3) return null;
    const fn = fr[fr.length - 1].fn, same = fr.filter(f => f.fn === fn);
    const recs = recMap(s);
    const argOf = f => f.vars.slice(0, 2).map(v => v.n + ' = ' + (pid(v.v) ? (recs.get(pid(v.v)) ? nodeName(recs.get(pid(v.v))) : '#' + pid(v.v)) : v.v && v.v.n ? 'NULL' : v.v && v.v.v !== undefined ? fmt(v.v.v) : v.v && v.v.r !== undefined ? 'the same ' + ((recs.get(v.v.r) || {}).c || 'object') : '?')).join(', ');
    const lastArgs = same.slice(-3).map(argOf);
    const allSame = new Set(same.slice(-5).map(argOf)).size === 1;
    let text = `🌀 Runaway recursion: \`${fn.replace(/ \(.*\)$/, '')}\` called itself ${same.length}+ levels deep. The last calls had ${lastArgs.map(a => '[' + a + ']').join(', ')}.`;
    if (allSame && /NULL/.test(lastArgs[0])) text += ' It keeps recursing even when the argument is NULL: the base case must return BEFORE the recursive call (and before any `->`).';
    else if (allSame) text += C.Q.support === 'adt' ? ' Nothing gets smaller between calls: pop BEFORE the recursive call so the stack shrinks, and stop when `isEmpty()` (that is the base case).' : ' The argument is the same every time, so the call never gets closer to the base case — pass the smaller problem (e.g. `head->next`).';
    else text += C.Q.lab === 3 ? ' It keeps coming back to the same vertices: mark the vertex as seen BEFORE the recursive calls and recurse only into neighbours that are not seen yet.' : ' Check that the base case is reachable from these arguments.';
    return { text, file: s.file, line: s.line, step: tr.length - 1 };
  }

  // ---------- crash detail ----------
  function nullCause(C, r) {
    const m = /dereferencing NULL in (.+?)\s+\((.+?) is NULL\)/.exec(r.crash.msg || ''); if (!m) return null;
    const tr = r.trace, ptr = m[2], use = m[1];
    const end = tr.length - 1, uf = userFrame(tr[end]); if (!uf) return null;
    const T = C.Q.tests[r.idx];
    if (/^\w+$/.test(ptr)) {
      // last step (same call) where ptr was non-NULL
      let k = -1, seenNull = false;
      for (let i = end; i >= 0; i--) {
        const u = userFrame(tr[i]); if (!u || u.fr.fn !== uf.fr.fn || u.i !== uf.i) break;
        const v = u.fr.vars.find(x => x.n === ptr);
        if (!v) break;
        if (pid(v.v)) { k = i; break; } else seenNull = true;
      }
      if (k >= 0 && k < end) {
        const recs = recMap(tr[k]); const was = recs.get(pid(userFrame(tr[k]).fr.vars.find(x => x.n === ptr).v));
        return { text: `🎯 NULL: \`${ptr}\` was on node ${was ? nodeName(was) : '?'}${was && !pid(was.f[nextF(C.R.meta || r.meta || {}, was.c)]) ? ' (the last node)' : ''} and became NULL at ${C.at(tr[k + 1].file, tr[k + 1].line)}; then ${C.at(r.crash.file, r.crash.line)} used \`${use}\`. Check \`${ptr} != NULL\` before using it — or stop one node earlier.`, file: tr[k + 1].file, line: tr[k + 1].line, step: k + 1 };
      }
      if (tr[end].frames.filter(f => f.fn === uf.fr.fn).length > 1) return { text: `🎯 NULL in recursion: \`${uf.fr.fn.replace(/ \(.*\)$/, '')}\` kept calling itself until \`${ptr}\` was NULL (it ran off the end), then ${C.at(r.crash.file, r.crash.line)} used \`${use}\`. The base case must come FIRST: return before touching \`${ptr}->…\` when it is NULL (or when it is the last node).`, file: r.crash.file, line: r.crash.line, step: end };
      return { text: `🎯 NULL: \`${ptr}\` was already NULL when \`${uf.fr.fn.replace(/ \(.*\)$/, '')}\` reached ${C.at(r.crash.file, r.crash.line)}${T && /empty|none|zero/i.test(T.name) ? ` — this test ("${T.name}") passes an EMPTY structure` : ''}. Handle that case first (e.g. \`if (${ptr} == NULL) …\`) before using \`${use}\`.`, file: r.crash.file, line: r.crash.line, step: end };
    }
    const base = ptr.replace(/->\w+$/, '');
    return { text: `🎯 NULL: \`${ptr}\` is NULL — \`${base}\` is the LAST node, so \`${use}\` goes past the end. Test \`${ptr} != NULL\` first (in \`a && b\` the left side is checked first, so put the NULL check on the left).`, file: r.crash.file, line: r.crash.line, step: end };
  }
  function deleteCause(C, r) {
    const tr = r.trace, msg = r.crash.msg || '';
    const m = /#(\d+), which was deleted/.exec(msg) || /#(\d+) was already deleted/.exec(msg); if (!m) return null;
    const id = +m[1];
    let k = -1; for (let i = 1; i < tr.length; i++) { const x = tr[i].recs.find(y => y.id === id), p = tr[i - 1].recs.find(y => y.id === id); if (x && x.d && (!p || !p.d)) { k = i; break; } }
    const x = (tr[k >= 0 ? k : tr.length - 1].recs.find(y => y.id === id)) || { id, f: {} };
    const dbl = /already deleted|double/.test(msg);
    const via = /\(([\w.>-]+) → #\d+, which was deleted\)/.exec(msg);
    const member = via && via[1].split(/\.|->/).pop();
    if (!dbl && member && memberField(r.meta || {}, member) && k >= 0) {
      return { text: `🧷 Dangling \`${member}\`: ${NN(x)} was deleted at ${C.at(tr[k].file, tr[k].line)}, but \`${member}\` still points to it, and ${C.at(r.crash.file, r.crash.line)} follows it. When you delete a node, update EVERY pointer to it — here \`${member}\` (e.g. set it to NULL when the structure becomes empty, or move it to the new last node).`, file: tr[k].file, line: tr[k].line, step: k };
    }
    const del = k >= 0 ? C.at(tr[k].file, tr[k].line) : 'an earlier line';
    const text = dbl ? `🗑️ Double delete: ${NN(x)} was first deleted at ${del}, and ${C.at(r.crash.file, r.crash.line)} deletes it again. Each node must be deleted exactly once.`
      : `🗑️ Use after delete: ${NN(x)} was deleted at ${del}, but ${C.at(r.crash.file, r.crash.line)} still reads it. Read what you need (e.g. its \`next\`) into a variable BEFORE the \`delete\`, or delete later.`;
    return { text, file: k >= 0 ? tr[k].file : r.crash.file, line: k >= 0 ? tr[k].line : r.crash.line, step: k >= 0 ? k : tr.length - 1 };
  }
  function uninitCause(C, r) {
    const tr = r.trace, msg = r.crash.msg || '';
    const mm = /uninitialized member '(\w+)'/.exec(msg);
    if (mm) {
      const name = mm[1];
      // point at the constructor (the place that should have set it)
      for (const fn in (C.R.code || {})) { const L = C.R.code[fn].split('\n'); const i = L.findIndex(l => new RegExp('(\\w+)::\\1\\s*\\(').test(l) && !/::~/.test(l)); if (i >= 0) {
        const shadow = new RegExp('\\b' + name + '\\s*\\)|\\b' + name + '\\s*,').test(L[i]);
        return { text: `❓ Member never set: \`${name}\` is a data member, and the constructor at ${C.at(fn, i + 1)} never assigns it${shadow ? ` — its parameter is also called \`${name}\`, so inside the constructor \`${name}\` means the PARAMETER. \`${name} = ${name};\` assigns the parameter to itself. Write \`this->${name} = ${name};\`` : ''}.`, file: fn, line: i + 1, step: null }; } }
      return null;
    }
    const crashFn = (userFrame(tr[tr.length - 1]) || { fr: {} }).fr.fn;
    let m = /uninitialized value: (\w+)/.exec(msg);
    if (m) {
      const name = m[1];
      for (let i = 0; i < tr.length; i++) { const u = userFrame(tr[i]); if (u && u.fr.fn === crashFn && u.fr.vars.some(v => v.n === name)) return { text: `❓ Uninitialized: \`${name}\` was declared at ${C.at(tr[i].file, tr[i].line)} without a starting value, then read. Give it one (e.g. \`int ${name} = 0;\`).`, file: tr[i].file, line: tr[i].line, step: i }; }
    }
    if (/uninitiali[sz]ed pointer/.test(msg)) {
      const meta = r.meta || {}, last = tr[tr.length - 1];
      for (const x of last.recs) {
        if (!isN(meta, x) || x.d) continue;
        for (const f of ptrFields(meta, x.c)) if (x.f[f] && x.f[f].u) {
          let k = 0; for (let i = 0; i < tr.length; i++) if (tr[i].recs.some(y => y.id === x.id)) { k = i; break; }
          return { text: `❓ Never set: ${NN(x)} was created at ${C.at(tr[k].file, tr[k].line)}, but its \`${f}\` was never assigned (garbage). Set every pointer field of a new node.`, file: tr[k].file, line: tr[k].line, step: k };
        }
      }
    }
    if (/uninitiali[sz]ed value/.test(msg)) {
      for (let i = tr.length - 1; i >= 0; i--) { const s = tr[i]; if (!/^return/.test(s.note || '')) continue; const u = userFrame(s); const bad = u && u.fr.vars.filter(v => v.v && v.v.u && !v.ptr); if (bad && bad.length) { let d = i; for (let j = 0; j <= i; j++) { const uu = userFrame(tr[j]); if (uu && uu.fr.vars.some(v => v.n === bad[0].n)) { d = j; break; } } return { text: `❓ Uninitialized: the function returned \`${bad[0].n}\`, which was declared at ${C.at(tr[d].file, tr[d].line)} without a starting value and never assigned on this path (this test: "${(C.Q.tests[r.idx] || {}).name}"). Initialize it where it is declared.`, file: tr[d].file, line: tr[d].line, step: d }; } }
    }
    return null;
  }

  function arrayCause(C, r) {
    const m = /Out-of-bounds array access: index (-?\d+), array size (\d+) \((.+?)\)/.exec(r.crash.msg || ''); if (!m) return null;
    const idx = +m[1], n = +m[2], ex = m[3];
    let t = `📏 Index ${idx} in \`${ex}\`, but the array only has indices 0..${n - 1} (${C.at(r.crash.file, r.crash.line)}).`;
    if (idx === n && /queue/i.test(C.Q.title + C.Q.id)) t += ' In a circular queue the index must wrap around: `back = (back + 1) % capacity;` (same for front).';
    else if (idx === n) t += ' The index ran one past the end: check `<` vs `<=`, or whether it should wrap around with `%`.';
    else if (idx < 0 && /top/.test(ex)) t += ' `top` went below 0: it points AT the top element, so read `items[top]` before decrementing (`return items[top--];`), and check `isEmpty()` first.';
    else if (idx < 0) t += ' The index went below 0: decrement after using it, and check for empty first.';
    return { text: t, file: r.crash.file, line: r.crash.line, step: r.trace && r.trace.length ? r.trace.length - 1 : null };
  }
  function ringCause(C, r) {
    if (!C.Q.circular || !r.trace || !r.trace.length) return null;
    const tr = r.trace, meta = r.meta || {}, k = lastLive(tr, meta);
    for (const x of tr[k].recs) {
      if (!isN(meta, x) || x.d) continue; const nf = nextF(meta, x.c), v = x.f[nf];
      if (v && (v.n || v.u)) {
        let c = 0; for (let i = 0; i < tr.length; i++) if (tr[i].recs.some(y => y.id === x.id)) { c = i; break; }
        return { text: `⭕ Broken ring: in a circular list every \`${nf}\` must point to a node, but ${NN(x)} has \`${nf}\` = ${v.n ? 'NULL' : 'never set'} (created at ${C.at(tr[c].file, tr[c].line)}). A single node must point to ITSELF (\`n->${nf} = n;\`); otherwise link it between tail and tail->${nf}.`, file: tr[c].file, line: tr[c].line, step: c };
      }
    }
    return null;
  }
  function sharedCause(C, r) {
    const tr = r.trace, meta = r.meta || {}; if (!tr) return null;
    for (let i = 0; i < tr.length; i++) {
      const owners = new Map();
      for (const x of tr[i].recs) {
        if (x.d || !x.f || isN(meta, x) || x.k !== 'obj') continue;
        for (const f in x.f) { const p = pid(x.f[f]); if (!p) continue; const o = owners.get(p); if (o && o.id !== x.id && o.c === x.c) { const n = tr[i].recs.find(y => y.id === p); return { text: `👯 Shared nodes: two different \`${x.c}\` objects point to the same ${n ? NN(n) : 'node'} (\`${o.l || '#' + o.id}.${o.f}\` and \`${x.l || '#' + x.id}.${f}\`) after ${C.at(tr[i].file, tr[i].line)}. That is a SHALLOW copy: when one is changed or destroyed, the other breaks. A copy must create NEW nodes with the same values.`, file: tr[i].file, line: tr[i].line, step: i }; } owners.set(p, { id: x.id, c: x.c, l: x.l, f }); }
      }
    }
    return null;
  }
  function localCause(C, r) {
    const tr = r.trace; if (!tr) return null;
    for (let i = tr.length - 1; i >= 0; i--) {
      const s = tr[i], m = /^return(?: from (\S+))?.*?#(\d+)/.exec(s.note || ''); if (!m) continue;
      const x = s.recs.find(y => y.id === +m[2]); if (!x || x.h) continue;
      return { text: `🏠 Dangling address: the function returned the address of a LOCAL object${x.l ? ` (\`${x.l}\`)` : ''} at ${C.at(s.file, s.line)}. Locals are destroyed when the function returns, so the caller reads dead memory. Return a pointer to a node made with \`new\` — with a local dummy node, return \`dummy.next\`.`, file: s.file, line: s.line, step: i };
    }
    return null;
  }

  // ---------- wrong output: labelled parts of the print ----------
  function outputCause(C, r) {
    if (r.expected === undefined || r.expected === null) return null;
    const got = String(r.output || '').split('\n'), exp = String(r.expected || '').split('\n');
    let li = 0; while (li < exp.length && got[li] === exp[li]) li++;
    if (li >= exp.length && got.length <= exp.length) return null;
    const g = got[li] || '', e = exp[li] || '';
    const F = [];
    const ex = /(\w*Exception)\b/.exec(g);
    if (ex && !/Exception/.test(e)) {
      // find the throw that produced this line: last 'throw' step whose output ends before this line's exception text
      const tr = r.trace || [];
      const pos = got.slice(0, li).reduce((a, l) => a + l.length + 1, 0) + ex.index;
      let k = -1; for (let i = 0; i < tr.length; i++) if (/^throw\b/.test(tr[i].note || '') && String(tr[i].out || '').length <= pos) k = i;
      const st = k >= 0 ? tr[k] : null;
      const fnName = st && st.frames && st.frames.length ? (st.frames[st.frames.length - 1].fn || '') : '';
      const where = st ? ` at ${C.at(st.file, st.line)}${fnName ? ` in \`${fnName}\`` : ''}` : '';
      const adtThrow = st && /EMPTY/.test(st.note || '');
      const tip = adtThrow ? `That is \`${(st.note.match(/— (.*)/) || [])[1] || 'an operation on an empty structure'}\`: check \`isEmpty()\` first — usually that is your base case or your loop condition.`
        : C.Q.lab === 3 ? 'The test expected normal output here, so the key or vertex it asked for IS there: your search did not find it. Check the probe walk (i = (i + 1) % m; a DELETED slot does not stop a search) or the name ↔ id lookup, and throw only where the task says.'
        : C.Q.type === 'impl' ? 'Your own empty / full / index check fired although the structure was NOT empty / full / out of range here — check that condition and the counter it reads (size / count / top / front / back).'
        : 'Something ran pop / peek / dequeue on an EMPTY structure: check `isEmpty()` first — usually that is your base case or loop condition.';
      F.push({ text: `💥 Your code threw \`${ex[1]}\`${where} where the test expected normal output \`${e.trim()}\`. ${tip}`, file: st ? st.file : null, line: st ? st.line : null, step: k >= 0 ? k : null }); return F;
    }
    const meta = r.meta || {};
    const prevDetail = () => {
      const tr = r.trace; if (!tr || !tr.length) return '';
      let k = -1; for (let i = tr.length - 1; i >= 0; i--) if (tr[i].retFrom && tr[i].recs.some(x => isN(meta, x) && !x.d)) { k = i; break; }
      if (k < 0) k = lastLive(tr, meta);
      const s = tr[k >= 0 ? k : tr.length - 1], recs = recMap(s);
      for (const a of s.recs) {
        if (!isN(meta, a) || a.d || !ptrFields(meta, a.c).includes('prev')) continue;
        const b = recs.get(pid(a.f[nextF(meta, a.c)])); if (!b || b.d) continue;
        if (pid(b.f.prev) !== a.id) {
          const now = pid(b.f.prev) ? recs.get(pid(b.f.prev)) : null;
          let set = -1; for (let i = (k >= 0 ? k : tr.length - 1); i > 0; i--) { const x = tr[i].recs.find(y => y.id === b.id), y = tr[i - 1].recs.find(z => z.id === b.id); if (x && (!y || JSON.stringify(y.f.prev) !== JSON.stringify(x.f.prev))) { set = i; break; } }
          return ` ${cap(NN(b))} comes after ${NN(a)}, but its \`prev\` points to ${now ? NN(now) : 'NULL'}${set > 0 ? ` (last set at ${C.at(tr[set].file, tr[set].line)})` : ''}. After changing a \`next\`, also fix the \`prev\` of the node it points to.`;
        }
      }
      return '';
    };
    // doubly linked prints: forward part right, backward part wrong
    for (const lab of ['| backward:', ' back:']) {
      if (e.includes(lab) && g.includes(lab)) {
        const [ef, eb] = e.split(lab), [gf, gb] = g.split(lab);
        if (ef === gf && eb !== gb) { const d = prevDetail(); F.push({ text: `↔️ prev links: walking forward (next) gives the right list, but walking backward (prev) does not — expected \`${lab.replace('|', '').trim()}${eb}\`, got \`${lab.replace('|', '').trim()}${gb}\`.` + (d || ' Some insert/remove updated `next` but not the matching `prev`.'), step: null }); return F; }
      }
    }
    const tag = (s, re) => { const m = re.exec(s); return m ? m[1] : null; };
    const pairs = [['size', /size=(\S+)/], ['tail', /tail=(\S+)/], ['back', /<- back\(([^)]*)\)/]];
    const strip = s => s.replace(/size=\S+|tail=\S+|<- back\([^)]*\)/g, '');
    if (strip(g) === strip(e)) for (const [nm, re] of pairs) {
      const a = tag(e, re), b = tag(g, re);
      if (a !== null && a !== b) {
        if (nm === 'size') F.push({ text: `🔢 size: the elements are right but \`size\` is wrong (expected ${a}, got ${b}). Some insert/remove does not update \`size\` — or updates it on the wrong path (e.g. only in one branch).`, step: null });
        else F.push({ text: `🔚 ${nm}: the elements are right but \`${nm}\` is wrong (expected ${a}, got ${b}). Update \`${nm}\` when you insert or remove at the END, and when the structure becomes empty (set it to NULL) or gets its first node.`, step: null });
      }
    }
    if (F.length) return F;
    // missing / extra values in a printed list
    const nums = s => (s.match(/-?\d+/g) || []);
    const en = nums(e), gn = nums(g);
    if (C.Q.support === 'adt' && en.length && !gn.length && /\[bottom\]|front|back|\[top\]/.test(g)) { F.push({ text: `♻️ Not restored: after your function the structure is EMPTY, but it had to keep its elements (expected \`${e.trim()}\`). Everything you pop/dequeue must be pushed/enqueued back — from your temporary, or after the recursive call.`, step: null }); return F; }
    if ((en.length || gn.length) && /->|<->|\[|\(|:/.test(e + g) && Math.abs(en.length - gn.length) <= 20) {
      const cnt = a => a.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
      const ce = cnt(en), cg = cnt(gn);
      const miss = [], extra = [];
      for (const x in ce) for (let i = 0; i < ce[x] - (cg[x] || 0); i++) miss.push(x);
      for (const x in cg) for (let i = 0; i < cg[x] - (ce[x] || 0); i++) extra.push(x);
      if (miss.length || extra.length) F.push({ text: `📋 Output line ${li + 1}: ` + [miss.length ? `missing ${miss.join(', ')}` : '', extra.length ? `extra ${extra.join(', ')}` : ''].filter(Boolean).join('; ') + ` — expected \`${e.trim()}\`, got \`${g.trim()}\`.`, step: null });
      else if (en.join() !== gn.join()) {
        // one value one position off = the classic stop-one-too-early / too-late loop
        const fe = nums(e.split('|')[0]), fg = nums(g.split('|')[0]);
        let k = 0; while (k < fe.length && fe[k] === fg[k]) k++;
        if (k + 1 < fe.length && fe.length === fg.length && fe[k] === fg[k + 1] && fe[k + 1] === fg[k] && fe.slice(k + 2).join() === fg.slice(k + 2).join())
          F.push({ text: `🎯 Off by one node: on output line ${li + 1}, \`${fg[k]}\` and \`${fg[k + 1]}\` are swapped — one value landed one position too early (or too late). Typical cause: the search loop stopped one node early/late. Ask: after the loop, which node is the walker on? Compare e.g. \`p != tail\` with \`p->next != tail\`, and \`<\` with \`<=\`.`, step: null });
        else F.push({ text: `📋 Output line ${li + 1}: the right values in the wrong order — expected \`${e.trim()}\`, got \`${g.trim()}\`.`, step: null });
      }
      if (false) F.push({ text: `📋 Output line ${li + 1}: the right values in the wrong order — expected \`${e.trim()}\`, got \`${g.trim()}\`.`, step: null });
    }
    if (!F.length && (e || g)) F.push({ text: `📋 First difference at output line ${li + 1}: expected \`${e.trim() || '(nothing)'}\`, got \`${g.trim() || '(nothing)'}\`.`, step: null });
    return F;
  }

  // ---------- hashing / graphs: what the failing test checks (each test carries its own tip) ----------
  function projCause(C, r, T) {
    if (C.Q.lab !== 3 || !T || !T.tip) return null;
    return { text: '🎯 What this test checks: ' + T.tip };
  }

  // ---------- one failing test ----------
  function diagnose(Q, R, i) {
    const r = R.results[i]; if (!r || r.status === 'pass') return [];
    r.idx = i;
    const C = ctxOf(Q, R), out = [];
    findDummies(r.trace, r.meta || {}, Q);
    const add = f => { if (f) [].concat(f).forEach(x => { if (x && x.text && !out.some(y => y.text === x.text)) out.push(x); }); };
    try {
      if (C.Q.type === 'impl') add(sharedCause(C, r));          // a shallow copy is the root of whatever crashes later
      const eL = String(r.expected || '').split('\n'), gL = String(r.output || '').split('\n'); gL.pop();
      const nextExp = gL.every((l, j) => l === eL[j]) ? eL[gL.length] || '' : '';
      const exExp = /(\w+Exception)/.exec(nextExp);
      if (exExp && r.crash && /NULL|deleted|Out-of-bounds/.test(r.crash.msg)) add({ text: `🚩 This test calls an operation on an EMPTY (or full) structure and expects \`${exExp[1]}\` to be thrown (see the expected output). Check the state and \`throw\` BEFORE touching any node or index.` });
      if (C.Q.lab === 3) add(projCause(C, r, Q.tests[i]));
      if (r.status === 'timeout' || (r.crash && /too much output/.test(r.crash.msg))) add(cycleCause(C, r) || (C.Q.lab === 3 ? null : stallCause(C, r)));
      if (r.crash) {
        const m = r.crash.msg || '';
        if (/Stack overflow/.test(m)) add(recursionCause(C, r));
        if (/dereferencing NULL/.test(m)) add(nullCause(C, r));
        if (/deleted|double free/.test(m)) add(deleteCause(C, r));
        if (/uninitiali[sz]ed/.test(m)) add(uninitCause(C, r));
        if (/destroyed local object/.test(m)) add(localCause(C, r));
        if (/Out-of-bounds/.test(m)) add(arrayCause(C, r));
        if (/NULL|uninitiali/.test(m) || r.status === 'timeout') add(ringCause(C, r));
      }
      if (r.status !== 'timeout' && !(r.crash && r.crash.kind !== 'exception') && !r.outOk) add(outputCause(C, r));
      if (!r.crash && !r.outOk) add(ringCause(C, r));
      if (r.leak) add(leakCause(C, r));
      const T = Q.tests[i];
      if (C.Q.type === 'impl' && /self/i.test(T.name)) add({ text: '🪞 This test does `a = a;` — `operator=` must start with `if (this == &other) return *this;` BEFORE it releases anything, or it deletes the very nodes it is about to copy.' });
      if (!r.crash && !out.length && r.trace && r.trace.length) add(cycleCause(C, r));
    } catch (e) { if (typeof console !== 'undefined') console.error('doctor', e); }
    return out;
  }

  // ---------- across tests: which kind of input fails? speed ----------
  const EDGE = /\bempty\b|\bnone\b|\bzero\b|\bone\b|\bsingle\b|\bonly\b|\bfront\b|\bfirst\b|\bhead\b|\blast\b|\bback\b|\bend\b|\btail\b|not (found|present)|absent|\bmissing\b|k\s*=\s*0|\bsame\b/i;
  function summary(Q, R, ref) {
    const out = [];
    if (!R || R.compile || !R.results) return out;
    const fail = R.results.map((r, i) => ({ r, i, T: Q.tests[i] })).filter(x => x.r.status !== 'pass');
    const pass = R.results.filter(r => r.status === 'pass');
    if (fail.length && pass.length && fail.every(x => EDGE.test(x.T.name))) {
      const names = fail.map(x => `"${x.T.name}"`).join(', ');
      const kinds = [];
      if (fail.some(x => /\bempty\b|\bnone\b|\bzero\b/i.test(x.T.name))) kinds.push('an EMPTY structure (check before the first `->`)');
      if (fail.some(x => /\bone\b|single|only/i.test(x.T.name))) kinds.push('a SINGLE node (it is both the first and the last)');
      if (fail.some(x => /\bfront\b|\bfirst\b|\bhead\b/i.test(x.T.name))) kinds.push('the FRONT (front/head itself must change)');
      if (fail.some(x => /\blast\b|\bback\b|\bend\b|\btail\b/i.test(x.T.name))) kinds.push('the END (tail/back, or stop-one-before at the last node)');
      if (fail.some(x => /not (found|present)|absent|missing/i.test(x.T.name))) kinds.push('a value that is NOT there (the loop must finish cleanly)');
      out.push({ text: `🧭 Only the special cases fail: ${names}. Your general case works — handle ${kinds.length ? kinds.join('; ') : 'these inputs'} separately.` });
    }
    return out;
  }
  return { diagnose, summary, findCycle };
})();

