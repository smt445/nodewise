// ============================================================
//  Visualizer: stable layout over a whole trace + SVG render per step
// ============================================================
const VIZ = (() => {
  const CW = 100, RH = 108, NH = 32, PADT = 64;
  let PADL = 150;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SUB = '₀₁₂₃₄₅₆₇₈₉';
  const sub = n => String(n).split('').map(d => SUB[+d]).join('');

  let CUR_RECS = null;   // recs of the step being rendered (so embedded objects can be shown by value)
  function valText(v, recs) {
    if (!v) return '?';
    recs = recs || CUR_RECS;
    if (v.u) return '?';
    if (v.n) return 'NULL';
    if (v.c !== undefined) return v.c === '\0' ? "'\\0'" : "'" + v.c + "'";
    if (v.s !== undefined) return '"' + v.s + '"';
    if (v.v !== undefined) return typeof v.v === 'boolean' ? (v.v ? 'true' : 'false') : (Number.isInteger(v.v) ? String(v.v) : String(+v.v.toFixed(4)));
    if (v.p !== undefined) {
      const r = recs && recs.get(v.p);
      if (r && r.k === 'arr') return `→ ${r.l || 'array'}[${v.o}]`;
      if (r && r.k === 'obj' && r.f) { const d = dataOf(r); return `→ #${v.p}${d !== null ? ' (' + d + ')' : ''}`; }
      return '→ #' + v.p;
    }
    if (v.r !== undefined) { const r = recs && recs.get(v.r); if (r && r.k === 'obj' && r.f) { const ks = Object.keys(r.f); if (ks.length <= 3 && ks.every(k => r.f[k] && r.f[k].p === undefined && r.f[k].r === undefined)) return '(' + ks.map(k => valText(r.f[k])).join(', ') + ')'; } return r ? (r.k === 'arr' ? 'array' : `${r.c} object`) : 'object'; }
    if (v.lp) return v.lp;
    return '?';
  }
  function dataOf(r) {
    if (!r.f) return null;
    for (const k of ['data', 'item', 'element', 'v', 'key', 'value']) if (r.f[k] && r.f[k].p === undefined && !r.f[k].n) return valText(r.f[k]);
    return null;
  }
  function selfPtrFields(meta, cls) { const m = meta[cls]; return m ? m.fields.filter(f => f.ptr && f.base === cls).map(f => f.n) : []; }
  function nextFieldOf(meta, cls) { const s = selfPtrFields(meta, cls); return s.includes('next') ? 'next' : s.find(f => f !== 'prev') || s[0]; }
  const isNode = (meta, r) => r && r.k === 'obj' && meta[r.c] && meta[r.c].node;
  const isTreeCls = (meta, cls) => { const sp = selfPtrFields(meta, cls); return sp.includes('left') && sp.includes('right'); };
  // binary trees: x = inorder position, y = depth, recomputed for every step (rotations / rebuilds move nodes)
  function treeLayout(s, meta) {
    const recs = new Map(s.recs.map(r => [r.id, r]));
    const nodes = s.recs.filter(r => isNode(meta, r) && isTreeCls(meta, r.c));
    const child = new Set();
    for (const r of nodes) for (const f of ['left', 'right']) { const v = r.f[f]; if (v && v.p && v.p !== r.id) child.add(v.p); }
    const roots = [];
    for (const c of s.recs) if (c.k === 'obj' && !isNode(meta, c)) for (const k in c.f) { const v = c.f[k]; if (v && v.p && recs.has(v.p) && !child.has(v.p) && !roots.includes(v.p)) roots.push(v.p); }
    for (const fr of s.frames) for (const v of fr.vars) if (v.v && v.v.p && recs.has(v.v.p) && isNode(meta, recs.get(v.v.p)) && !child.has(v.v.p) && !roots.includes(v.v.p)) roots.push(v.v.p);
    for (const r of nodes) if (!child.has(r.id) && !roots.includes(r.id)) roots.push(r.id);
    const pos = new Map(); let acc = 0, maxR = 0;
    const seen = new Set();
    const walk = (id, d) => {
      if (!id || seen.has(id)) return; const r = recs.get(id); if (!r || !isNode(meta, r)) return;
      seen.add(id);
      walk(r.f.left && r.f.left.p, d + 1);
      const w = nodeCells(meta, r).reduce((a, c) => a + c.w, 0);
      pos.set(id, { c: acc / CW, r: d * 0.78 }); acc += Math.max(w, 60) + 14; maxR = Math.max(maxR, d * 0.78);
      walk(r.f.right && r.f.right.p, d + 1);
    };
    for (const rt of roots) { walk(rt, 0); acc += 40; }
    let maxC = 0; for (const [, p] of pos) maxC = Math.max(maxC, p.c);
    return { pos, containerRow: new Map(), maxC, maxR: pos.size ? maxR : -1, tree: true };
  }

  // ---------- stable layout for a whole trace ----------
  function layout(trace, meta) {
    const pos = new Map();
    const occ = new Set();
    const key = (c, r) => Math.round(c * 2) + ',' + Math.round(r * 5);
    const place = (id, c, r) => { let g = 0; while (occ.has(key(c, r)) && g++ < 20) r += 0.62; pos.set(id, { c, r }); occ.add(key(c, r)); };
    let rows = 0;
    const s0 = trace[0];
    const m0 = new Map(s0.recs.map(r => [r.id, r]));
    const containerRow = new Map();
    const walkPlace = (startId, m) => {
      if (!startId || pos.has(startId)) return false;
      const r0 = m.get(startId); if (!isNode(meta, r0)) return false;
      const nf = nextFieldOf(meta, r0.c);
      let id = startId, col = 0; const seen = new Set();
      const row = rows;
      while (id && !seen.has(id)) {
        seen.add(id);
        const r = m.get(id); if (!isNode(meta, r)) break;
        if (!pos.has(id)) place(id, col, row);
        col++;
        const nv = r.f[nf]; id = nv && nv.p;
      }
      rows++;
      return true;
    };
    // containers in creation order
    const conts = s0.recs.filter(r => r.k === 'obj' && !isNode(meta, r) && !r.own && (r.l || r.h));
    for (const c of conts) {
      for (const k in c.f) { const v = c.f[k]; if (v && v.p) { const before = rows; if (walkPlace(v.p, m0)) { if (!containerRow.has(c.id)) containerRow.set(c.id, before); } else if (pos.has(v.p) && !containerRow.has(c.id)) containerRow.set(c.id, pos.get(v.p).r); } }
    }
    for (const fr of s0.frames) for (const v of fr.vars) if (v.v && v.v.p) walkPlace(v.v.p, m0);
    for (const r of s0.recs) if (isNode(meta, r) && !pos.has(r.id)) walkPlace(r.id, m0);
    // later nodes
    const relCache = trace.map(s => new Map(s.recs.map(r => [r.id, r])));
    let laneCol = 0, laneRow = null;
    for (let k = 1; k < trace.length; k++) {
      for (const r of trace[k].recs) {
        if (!isNode(meta, r) || pos.has(r.id)) continue;
        let done = false;
        for (let j = k; j < trace.length && !done; j++) {
          const m = relCache[j]; const me = m.get(r.id); if (!me) break;
          const sp = selfPtrFields(meta, me.c);
          for (const f of sp) {
            const t = me.f[f];
            if (t && t.p && pos.has(t.p)) {
              const Q = pos.get(t.p);
              const dc = f === 'prev' ? 1 : -1;
              if (!occ.has(key(Q.c + dc, Q.r))) place(r.id, Q.c + dc, Q.r); else place(r.id, Q.c + dc / 2, Q.r + 0.62);
              done = true; break;
            }
          }
          if (done) break;
          for (const [id, o] of m) {
            if (!pos.has(id) || !isNode(meta, o)) continue;
            for (const f of selfPtrFields(meta, o.c)) {
              const t = o.f[f];
              if (t && t.p === r.id) {
                const Q = pos.get(id); const dc = f === 'prev' ? -1 : 1;
                if (!occ.has(key(Q.c + dc, Q.r))) place(r.id, Q.c + dc, Q.r); else place(r.id, Q.c + dc / 2, Q.r + 0.62);
                done = true; break;
              }
            }
            if (done) break;
          }
        }
        if (!done) { if (laneRow === null) laneRow = rows + 0.3; place(r.id, laneCol++, laneRow); }
      }
      // containers appearing later (local list objects, result lists)
      for (const r of trace[k].recs) {
        if (r.k === 'obj' && !isNode(meta, r) && !r.own && !containerRow.has(r.id)) {
          for (const kk in r.f) { const v = r.f[kk]; if (v && v.p && pos.has(v.p)) { containerRow.set(r.id, pos.get(v.p).r); break; } }
        }
      }
    }
    let minC = 0;
    for (const [, p] of pos) minC = Math.min(minC, p.c);
    if (minC < 0) for (const [, p] of pos) p.c -= minC;
    let maxC = 0, maxR = 0;
    for (const [, p] of pos) { maxC = Math.max(maxC, p.c); maxR = Math.max(maxR, p.r); }
    return { pos, containerRow, maxC, maxR: pos.size ? maxR : -1 };
  }

  // ---------- geometry ----------
  function nodeCells(meta, r) {
    const m = meta[r.c]; const cells = [];
    const sp = selfPtrFields(meta, r.c);
    if (sp.includes('left') && sp.includes('right')) {
      cells.push({ f: 'left', ptr: true, w: 18 });
      for (const f of m.fields) if (!(f.ptr && f.base === r.c)) cells.push({ f: f.n, ptr: f.ptr > 0, w: f.ptr ? 18 : Math.max(30, 10 + 7.4 * valText(r.f[f.n]).length) });
      for (const f of sp) if (f !== 'left' && f !== 'right') cells.push({ f, ptr: true, w: 18 });
      cells.push({ f: 'right', ptr: true, w: 18 });
      return cells;
    }
    if (sp.includes('prev')) cells.push({ f: 'prev', ptr: true, w: 20 });
    for (const f of m.fields) if (!(f.ptr && f.base === r.c)) cells.push({ f: f.n, ptr: f.ptr > 0, w: f.ptr ? 20 : Math.max(34, 10 + 8 * valText(r.f[f.n]).length) });
    for (const f of sp) if (f !== 'prev') cells.push({ f, ptr: true, w: 20 });
    return cells;
  }
  const nx = c => PADL + c * CW;
  const ny = r => PADT + r * RH;

  // ---------- render one step ----------
  function render(trace, idx, ctx) {
    const { meta, P } = ctx;
    const s = trace[idx];
    CUR_RECS = new Map(s.recs.map(r => [r.id, r]));
    const lay = s.recs.some(r => isNode(meta, r) && isTreeCls(meta, r.c)) ? treeLayout(s, meta) : ctx.lay;
    const prev = idx > 0 ? trace[idx - 1] : null;
    const recs = new Map(s.recs.map(r => [r.id, r]));
    const precs = prev ? new Map(prev.recs.map(r => [r.id, r])) : new Map();
    const born = new Set(s.recs.filter(r => !precs.has(r.id) && prev).map(r => r.id));
    PADL = ctx.padl || 150;
    const parts = [], over = [];
    const boxes = new Map(); // id -> {x,y,w,h,cells}
    // nodes
    for (const r of s.recs) {
      if (!isNode(meta, r)) continue;
      const p = lay.pos.get(r.id); if (!p) continue;
      const cells = nodeCells(meta, r);
      const w = cells.reduce((a, c) => a + c.w, 0);
      const x = nx(p.c), y = ny(p.r);
      boxes.set(r.id, { x, y, w, h: NH, cells });
    }
    // container boxes on the left of their row
    const contBoxes = new Map();
    const conts = s.recs.filter(r => r.k === 'obj' && !isNode(meta, r) && !r.own && (r.l || r.h));
    let freeContY = null;
    const usedRows = new Map();
    for (const c of conts) {
      const fields = (meta[c.c] ? meta[c.c].fields : []).filter(f => !f.cls && !f.arr);
      const h = 22 + fields.length * 18;
      let row = lay.tree ? null : lay.containerRow.has(c.id) ? lay.containerRow.get(c.id) : null;
      if (lay.tree && freeContY === null) freeContY = 30;
      let y;
      if (row !== null) { y = ny(row) - 6 + (usedRows.get(row) || 0); usedRows.set(row, (usedRows.get(row) || 0) + h + 8); }
      else { if (freeContY === null) freeContY = lay.maxR < 0 ? 30 : ny(lay.maxR + 1); y = freeContY; freeContY += h + 10; }
      if (lay.tree) { y = Math.max(y, 30); }
      const title = (c.l || c.c);
      const w = Math.max(104, 22 + 7.2 * (title.length + c.c.length), ...fields.map(f => 34 + 7.2 * (f.n.length + 6)));
      contBoxes.set(c.id, { x: 8, y, w, h, fields, rec: c });
    }
    // bottom area for ADTs / arrays
    let bottomY = Math.max(ny(lay.maxR + 1) - 10, freeContY || 0, ...[...contBoxes.values()].map(b => b.y + b.h + 16));
    if (lay.maxR < 0 && !conts.length) bottomY = 30;
    let bx = 12, bRowH = 0;
    const adtBoxes = [];
    const arrs = s.recs.filter(r => r.k === 'arr' && !(r.l && r.l[0] === '"'));
    const adts = s.recs.filter(r => r.k === 'adt');
    for (const a of adts) {
      const isStack = a.c === 'Stack';
      const n = a.items.length;
      const owner = a.own ? recs.get(a.own) : null;
      const label = (owner ? (owner.l || owner.c) + '.' : '') + (a.l || a.c);
      const cellW = Math.max(30, ...a.items.map(v => 10 + 8 * valText(v).length));
      const w = isStack ? Math.max(cellW + 16, 12 + 7.5 * label.length) : Math.max(70, 16 + n * (cellW + 2), 12 + 7.5 * label.length);
      const h = isStack ? 38 + Math.max(1, n) * 22 : 64;
      if (bx + w > 900) { bx = 12; bottomY += bRowH + 16; bRowH = 0; }
      adtBoxes.push({ a, x: bx, y: bottomY, w, h, isStack, label, cellW });
      bx += w + 18; bRowH = Math.max(bRowH, h);
    }
    for (const a of arrs) {
      const owner = a.own ? recs.get(a.own) : null;
      const label = (owner ? (owner.l || owner.c) + '.' : '') + (a.l || 'array #' + a.id);
      const cellW = Math.max(28, ...a.cells.map(v => 10 + 8 * valText(v).length));
      const w = Math.max(16 + a.cells.length * cellW, 12 + 7.5 * label.length);
      const marks = [];
      const mk = P && P.viz && P.viz.markers && P.viz.markers[a.l];
      if (mk && owner) for (const f of mk) { const v = owner.f[f]; if (v && v.v !== undefined) marks.push({ name: f, i: v.v }); }
      for (const fr of s.frames) for (const v of fr.vars) if (v.v && v.v.p === a.id) marks.push({ name: v.n, i: v.v.o });
      const h = 64 + marks.length * 13;
      if (bx + w > 900) { bx = 12; bottomY += bRowH + 16; bRowH = 0; }
      adtBoxes.push({ arr: a, x: bx, y: bottomY, w, h, label, cellW, owner, marks });
      bx += w + 18; bRowH = Math.max(bRowH, h);
    }
    const totalH = Math.max(bottomY + bRowH + 20, ny(lay.maxR + 1) - 20, 120);
    let totalW = Math.max(nx(lay.maxC + 1) + 40, bx + 20, 360);

    // ---- cycle detection from roots ----
    const cycleEdges = new Set();
    const roots = [];
    for (const c of conts) for (const k in c.f) { const v = c.f[k]; if (v && v.p) roots.push(v.p); }
    for (const fr of s.frames) for (const v of fr.vars) if (v.v && v.v.p) roots.push(v.v.p);
    let cycle = false;
    for (const rid of roots) {
      const r = recs.get(rid); if (!isNode(meta, r)) continue;
      const nf = nextFieldOf(meta, r.c);
      const seen = []; let id = rid;
      while (id) { const k = seen.indexOf(id); if (k >= 0) { cycle = true; for (let i = k; i < seen.length; i++) cycleEdges.add(seen[i]); break; } seen.push(id); const rr = recs.get(id); if (!rr || !rr.f) break; const v = rr.f[nf]; id = v && v.p; }
    }
    // a "circular" structure that is intended (CQueue) shouldn't scream
    const intendedCircle = !!(P && (P.circular || P.cls === 'CQueue'));

    // ---- draw node boxes ----
    const arrowParts = [];
    for (const r of s.recs) {
      const b = boxes.get(r.id); if (!b) continue;
      const pr = precs.get(r.id);
      let cls = 'nd';
      if (r.d) cls += ' del';
      if (r.lost) cls += ' lost';
      if (born.has(r.id)) cls += ' born';
      parts.push(`<g class="${cls}">`);
      parts.push(`<rect class="nbox" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="3"/>`);
      let cx = b.x;
      for (const c of b.cells) {
        const v = r.f[c.f];
        const changed = pr && pr.f && JSON.stringify(pr.f[c.f]) !== JSON.stringify(v);
        if (cx > b.x) parts.push(`<line class="nsep" x1="${cx}" y1="${b.y}" x2="${cx}" y2="${b.y + b.h}"/>`);
        if (c.ptr) {
          if (v && v.n) parts.push(`<line class="nullslash${changed ? ' chg' : ''}" x1="${cx + 3}" y1="${b.y + b.h - 4}" x2="${cx + c.w - 3}" y2="${b.y + 4}"/>`);
          else if (!v || v.u) parts.push(`<text class="uninit" x="${cx + c.w / 2}" y="${b.y + b.h / 2 + 5}" text-anchor="middle">?</text>`);
          else parts.push(`<circle class="pdot${changed ? ' chg' : ''}" cx="${cx + c.w / 2}" cy="${b.y + b.h / 2}" r="3.2"/>`);
          let badPrev = false;
          if (v && v.p && c.f === 'prev' && !r.d) { const x = recs.get(v.p); badPrev = !!(x && x.f && !x.d && !(x.f.next && x.f.next.p === r.id)); }  // a deleted node's stale arrows don't count
          if (v && v.p) arrowParts.push({ from: r.id, field: c.f, sx: cx + c.w / 2, sy: b.y + b.h / 2, to: v.p, changed, cyc: cycleEdges.has(r.id) && c.f === nextFieldOf(meta, r.c) && !intendedCircle, isPrev: c.f === 'prev', badPrev });
        } else {
          const dummy = r.l === 'head' || r.l === 'tail' || r.l === 'dummy';
          if (dummy) parts.push(`<rect class="dummyfill" x="${cx + 3}" y="${b.y + 3}" width="${c.w - 6}" height="${b.h - 6}"/>`);
          else parts.push(`<text class="ndata${changed ? ' chg' : ''}" x="${cx + c.w / 2}" y="${b.y + b.h / 2 + 5}" text-anchor="middle">${esc(valText(v))}</text>`);
        }
        cx += c.w;
      }
      parts.push(`<text class="nid" x="${b.x + b.w}" y="${b.y + b.h + 11}" text-anchor="end">#${r.id}</text>`);
      if (r.d) { parts.push(`<line class="xmark" x1="${b.x}" y1="${b.y}" x2="${b.x + b.w}" y2="${b.y + b.h}"/><line class="xmark" x1="${b.x}" y1="${b.y + b.h}" x2="${b.x + b.w}" y2="${b.y}"/>`); parts.push(`<text class="badge-del" x="${b.x}" y="${b.y + b.h + 23}">deleted</text>`); }
      if (r.lost) parts.push(`<text class="badge-lost" x="${b.x}" y="${b.y + b.h + 23}">LEAKED</text>`);
      if (r.l) parts.push(`<text class="nlabel" x="${b.x + b.w / 2}" y="${b.y - 4}" text-anchor="middle">${esc(r.l)}</text>`);
      parts.push('</g>');
    }
    // ---- containers ----
    for (const [, cb] of contBoxes) {
      const c = cb.rec;
      const pr = precs.get(c.id);
      parts.push(`<g class="cont"><rect class="cbox" x="${cb.x}" y="${cb.y}" width="${cb.w}" height="${cb.h}" rx="5"/>`);
      parts.push(`<text class="ctitle" x="${cb.x + 8}" y="${cb.y + 15}">${esc(c.l || c.c)}<tspan class="ccls" dx="6">${esc(c.c)}</tspan></text>`);
      cb.fields.forEach((f, i) => {
        const v = c.f[f.n]; const y = cb.y + 22 + i * 18 + 12;
        const changed = pr && pr.f && JSON.stringify(pr.f[f.n]) !== JSON.stringify(v);
        parts.push(`<text class="cfield" x="${cb.x + 8}" y="${y}">${esc(f.n)}</text>`);
        if (f.ptr) {
          if (v && v.p && (boxes.has(v.p))) { parts.push(`<circle class="pdot${changed ? ' chg' : ''}" cx="${cb.x + cb.w - 12}" cy="${y - 4}" r="3.2"/>`); arrowParts.push({ sx: cb.x + cb.w - 12, sy: y - 4, to: v.p, changed, fromCont: true }); }
          else parts.push(`<text class="cval${changed ? ' chg' : ''}" x="${cb.x + cb.w - 8}" y="${y}" text-anchor="end">${esc(v && v.n ? 'NULL' : valText(v, recs))}</text>`);
        } else parts.push(`<text class="cval${changed ? ' chg' : ''}" x="${cb.x + cb.w - 8}" y="${y}" text-anchor="end">${esc(valText(v, recs))}</text>`);
      });
      parts.push('</g>');
    }
    // ---- arrows ----
    const badPrevs = [];
    for (const a of arrowParts) {
      const t = boxes.get(a.to); if (!t) continue;
      const tr = recs.get(a.to);
      let cls = 'arr' + (a.changed ? ' chg' : '') + (a.cyc ? ' cyc' : '') + (a.isPrev ? ' prv' : '') + (a.badPrev && !a.changed ? ' badprv' : '') + (tr && tr.d ? ' dang' : '') + (a.fromCont ? ' fc' : '');
      const mk = a.cyc ? 'mcyc' : a.changed ? 'mchg' : (tr && tr.d) ? 'mdang' : a.badPrev ? 'mcyc' : a.isPrev ? 'mprv' : 'marr';
      if (a.badPrev) badPrevs.push(a);
      let d;
      const treeEdge = lay.tree && (a.field === 'left' || a.field === 'right') && !a.fromCont;
      if (treeEdge) {
        const tx = t.x + t.w / 2, ty = t.y - 1;
        if (t.y > a.sy) d = `M${a.sx},${a.sy} L${tx},${ty}`;
        else { const lift = 40 + Math.abs(a.sx - tx) * 0.1; d = `M${a.sx},${a.sy} C${a.sx},${a.sy + lift} ${tx},${ty - lift} ${tx},${ty}`; }
      } else if (a.from === a.to) { // self loop
        d = `M${a.sx},${a.sy} C${a.sx + 30},${a.sy - 46} ${t.x - 26},${t.y - 46} ${t.x + 6},${t.y}`;
      } else if (a.fromCont) {
        if (t.x - a.sx > CW * 1.2) {
          const tx = t.x + t.w / 2, ty = t.y - 2;
          const top = Math.min(a.sy, ty) - 46;
          d = `M${a.sx},${a.sy} C${a.sx + 40},${top} ${tx},${top} ${tx},${ty}`;
        } else {
          const tx = t.x - 2, ty = t.y + t.h / 2;
          d = `M${a.sx},${a.sy} C${a.sx + 30},${a.sy} ${tx - 30},${ty} ${tx},${ty}`;
        }
      } else {
        const sameRow = Math.abs((t.y) - (a.sy - NH / 2)) < 4;
        const forward = t.x > a.sx;
        if (a.isPrev) {
          const tx = t.x + t.w - 4, ty = t.y + t.h;
          if (sameRow && !forward && a.sx - (t.x + t.w) < CW) d = `M${a.sx},${a.sy} C${a.sx - 6},${a.sy + 30} ${tx + 6},${ty + 24} ${tx},${ty + 1}`;
          else d = `M${a.sx},${a.sy} C${a.sx},${a.sy + 56} ${tx},${ty + 56} ${tx},${ty + 1}`;
        } else if (sameRow && forward && t.x - a.sx < CW + 4) {
          d = `M${a.sx},${a.sy} L${t.x - 1},${a.sy}`;
        } else if (forward && Math.abs(t.y - (a.sy - NH / 2)) > 4) {
          const tx = t.x - 1, ty = t.y + t.h / 2;
          d = `M${a.sx},${a.sy} C${a.sx + 36},${a.sy} ${tx - 36},${ty} ${tx},${ty}`;
        } else {
          const tx = t.x + Math.min(14, t.w / 3), ty = t.y - 1;
          const lift = 30 + Math.min(70, Math.abs(a.sx - tx) * 0.18);
          d = `M${a.sx},${a.sy} C${a.sx + 10},${a.sy - lift - NH / 2} ${tx},${ty - lift} ${tx},${ty}`;
        }
      }
      parts.push(`<path class="${cls}" d="${d}" marker-end="url(#${mk})"/>`);
    }
    // ---- variable tags ----
    const tagsAt = new Map(); const nullVars = []; const otherVars = [];
    const nf = s.frames.length;
    const userFrames = s.frames.filter(f => !f.test).length;
    let ui = 0;
    s.frames.forEach((fr, fi) => {
      const top = fi === nf - 1;
      if (!fr.test) ui++;
      const pfr = prev && prev.frames[fi] && prev.frames[fi].fn === fr.fn ? prev.frames[fi] : null;
      for (const v of fr.vars) {
        const name = v.n + (!fr.test && userFrames > 1 ? sub(ui) : '') + (v.ref ? '&' : '');
        const pv = pfr && pfr.vars.find(x => x.n === v.n);
        const changed = prev && (!pv || JSON.stringify(pv.v) !== JSON.stringify(v.v));
        if (v.v && v.v.p && boxes.has(v.v.p)) {
          const arr = tagsAt.get(v.v.p) || []; arr.push({ name, top, changed, dang: recs.get(v.v.p) && recs.get(v.v.p).d }); tagsAt.set(v.v.p, arr);
        } else if (v.ptr && v.v && (v.v.n || v.v.u)) nullVars.push({ name, top, changed, val: v.v.n ? 'NULL' : '?' });
      }
    });
    for (const [id, tags] of tagsAt) {
      const b = boxes.get(id);
      tags.forEach((t, i) => {
        const y = b.y - 10 - i * 17 - (recs.get(id).l ? 12 : 0);
        const w = 10 + 7.4 * t.name.length;
        const x = b.x + b.w / 2 - w / 2 + (i % 2 ? 6 : -6) * 0;
        over.push(`<g class="vtag${t.top ? '' : ' old'}${t.changed ? ' chg' : ''}${t.dang ? ' dang' : ''}"><rect x="${x}" y="${y - 12}" width="${w}" height="15" rx="7.5"/><text x="${x + w / 2}" y="${y - 1}" text-anchor="middle">${esc(t.name)}</text></g>`);
        if (i === 0) over.push(`<line class="vstem${t.changed ? ' chg' : ''}" x1="${b.x + b.w / 2}" y1="${y + 3}" x2="${b.x + b.w / 2}" y2="${b.y - 1}" marker-end="url(#${t.changed ? 'mchg' : 'mvar'})"/>`);
      });
    }
    // null/uninit vars strip (top-left)
    let sx = 8;
    for (const t of nullVars) {
      const label = `${t.name} = ${t.val}`; const w = 12 + 7 * label.length;
      over.push(`<g class="vnull${t.top ? '' : ' old'}${t.changed ? ' chg' : ''}${t.val === '?' ? ' un' : ''}"><rect x="${sx}" y="6" width="${w}" height="16" rx="8"/><text x="${sx + w / 2}" y="18" text-anchor="middle">${esc(label)}</text></g>`);
      sx += w + 6;
    }
    totalW = Math.max(totalW, sx + 10);
    // ---- ADTs & arrays ----
    for (const B of adtBoxes) {
      if (B.a) {
        const a = B.a; const pa = precs.get(a.id);
        const changed = pa && JSON.stringify(pa.items) !== JSON.stringify(a.items);
        parts.push(`<g class="adt${changed ? ' chg' : ''}"><text class="atitle" x="${B.x}" y="${B.y + 12}">${esc(B.label)}</text>`);
        if (B.isStack) {
          const n = a.items.length; const top = B.y + 22;
          parts.push(`<path class="abox" d="M${B.x},${top} L${B.x},${B.y + B.h} L${B.x + B.w - 6},${B.y + B.h} L${B.x + B.w - 6},${top}"/>`);
          for (let i = 0; i < n; i++) { const v = a.items[n - 1 - i]; const y = top + 6 + i * 22; parts.push(`<rect class="acell${i === 0 ? ' atop' : ''}" x="${B.x + 5}" y="${y}" width="${B.w - 16}" height="19" rx="2"/><text class="aval" x="${B.x + (B.w - 6) / 2}" y="${y + 14}" text-anchor="middle">${esc(valText(v))}</text>`); }
          if (!n) parts.push(`<text class="aempty" x="${B.x + (B.w - 6) / 2}" y="${top + 20}" text-anchor="middle">empty</text>`);
          else parts.push(`<text class="ahint" x="${B.x + B.w - 2}" y="${top + 20}">← top</text>`);
        } else {
          const y = B.y + 22; const n = a.items.length;
          parts.push(`<path class="abox" d="M${B.x},${y} L${B.x + B.w},${y} M${B.x},${y + 28} L${B.x + B.w},${y + 28}"/>`);
          for (let i = 0; i < n; i++) { const x = B.x + 6 + i * (B.cellW + 2); parts.push(`<rect class="acell${i === 0 ? ' atop' : ''}" x="${x}" y="${y + 4}" width="${B.cellW}" height="20" rx="2"/><text class="aval" x="${x + B.cellW / 2}" y="${y + 18}" text-anchor="middle">${esc(valText(a.items[i]))}</text>`); }
          if (!n) parts.push(`<text class="aempty" x="${B.x + 8}" y="${y + 19}">empty</text>`);
          else parts.push(`<text class="ahint" x="${B.x + 6}" y="${y + 42}">front</text><text class="ahint" x="${B.x + 6 + (n - 1) * (B.cellW + 2) + B.cellW}" y="${y + 42}" text-anchor="end">back</text>`);
        }
        parts.push('</g>');
      } else {
        const a = B.arr; const pa = precs.get(a.id);
        parts.push(`<g class="arrv"><text class="atitle" x="${B.x}" y="${B.y + 12}">${esc(B.label)}</text>`);
        const y = B.y + 20;
        a.cells.forEach((v, i) => {
          const x = B.x + i * B.cellW;
          const ch = pa && JSON.stringify(pa.cells[i]) !== JSON.stringify(v);
          parts.push(`<rect class="acell${ch ? ' chg' : ''}" x="${x}" y="${y}" width="${B.cellW}" height="24"/><text class="aval${v && v.u ? ' un' : ''}" x="${x + B.cellW / 2}" y="${y + 16}" text-anchor="middle">${esc(v && v.u ? '·' : valText(v))}</text><text class="aidx" x="${x + B.cellW / 2}" y="${y + 36}" text-anchor="middle">${i}</text>`);
        });
        // index markers (int fields of owner) and pointer vars into array
        B.marks.forEach((m, k) => { const x = B.x + m.i * B.cellW + B.cellW / 2; const yy = y + 50 + k * 13; parts.push(`<text class="amark" x="${x - 4}" y="${yy}">▲ ${esc(m.name)} = ${m.i}</text>`); });
        parts.push('</g>');
      }
    }
    const defs = `<defs>
      <marker id="marr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="mh" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="mprv" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="mh prv" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="mchg" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="mh chg" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="mcyc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="mh cyc" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="mdang" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="mh dang" d="M0,0 L10,5 L0,10 z"/></marker>
      <marker id="mvar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="mh var" d="M0,0 L10,5 L0,10 z"/></marker>
    </defs>`;
    if (ctx.badges) for (const [id, txt] of ctx.badges) {
      const b = boxes.get(id); if (!b) continue;
      const t = '= ' + txt, w = 10 + 7 * t.length;
      over.push(`<g class="vbadge"><title>this node's call already returned ${esc(txt)}</title><rect x="${b.x + b.w - w / 2}" y="${b.y + NH - 2}" width="${w}" height="16" rx="8"/><text x="${b.x + b.w}" y="${b.y + NH + 10}" text-anchor="middle">${esc(t)}</text></g>`);
    }
    const svg = `<svg class="heap" xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">${defs}${parts.join('')}${over.join('')}</svg>`;
    return { svg, cycle: cycle && !intendedCircle, lostIds: s.recs.filter(r => r.lost).map(r => r.id), badPrev: badPrevs.map(a => '#' + a.from + '.prev → #' + a.to + ' (but #' + a.to + '.next ≠ #' + a.from + ')') };
  }

  // first "interesting" step: error, first lost node, first cycle
  function firstProblem(trace, meta, P) {
    // Only problems that LAST count: a node still unreachable the last time we see it, a cycle that is
    // still there when a function returns (or at the crash / end), prev/next disagreeing at a return.
    // Temporary states in the middle of a correct relink (a ring before the cut, a 2-cycle before
    // head->next = nullptr, a returned pointer in transit) are not reported.
    const N = trace.length;
    const circ = !!(P && (P.circular || P.cls === 'CQueue'));
    const lastSeen = new Map();
    trace.forEach((s, i) => { for (const r of s.recs) lastSeen.set(r.id, !!r.lost); });
    const realLeak = new Set(); for (const [id, lost] of lastSeen) if (lost) realLeak.add(id);
    const cycCache = new Map();
    const cycleAt = i => {
      if (cycCache.has(i)) return cycCache.get(i);
      const s = trace[i]; let found = false;
      const recs = new Map(s.recs.map(r => [r.id, r]));
      const roots = [];
      for (const r of s.recs) if (r.k === 'obj' && !isNode(meta, r)) for (const k in r.f) { const v = r.f[k]; if (v && v.p) roots.push(v.p); }
      for (const fr of s.frames) for (const v of fr.vars) if (v.v && v.v.p) roots.push(v.v.p);
      for (const rid of roots) {
        const r = recs.get(rid); if (!isNode(meta, r)) continue;
        const nf = nextFieldOf(meta, r.c); const seen = new Set(); let id = rid;
        while (id) { if (seen.has(id)) { found = true; break; } seen.add(id); const rr = recs.get(id); if (!rr || !rr.f || rr.d) break; const v = rr.f[nf]; id = v && v.p; }
        if (found) break;
      }
      cycCache.set(i, found); return found;
    };
    for (let i = 0; i < N; i++) {
      const s = trace[i];
      if (s.err) return { i, why: 'error' };
      if (s.recs.some(r => r.lost && realLeak.has(r.id))) return { i, why: 'leak' };
      if (!circ && cycleAt(i) && (i === 0 || !cycleAt(i - 1))) {
        for (let j = i; j < N && cycleAt(j); j++) if (trace[j].retFrom || trace[j].err || j === N - 1) return { i, why: 'cycle' };
      }
      if (s.retFrom) {
        const recs = new Map(s.recs.map(r => [r.id, r]));
        for (const r of s.recs) {
          if (!isNode(meta, r) || r.d) continue;
          const sp = selfPtrFields(meta, r.c); if (!sp.includes('prev')) continue;
          const nv = r.f[nextFieldOf(meta, r.c)]; if (!nv || !nv.p) continue;
          const b = recs.get(nv.p); if (!isNode(meta, b) || b.d) continue;
          const pv = b.f.prev; if (!pv || pv.p !== r.id) return { i, why: 'prev' };
        }
      }
    }
    return null;
  }

  function framesHTML(s, trace) {
    const recs = new Map(s.recs.map(r => [r.id, r]));
    if (!s.frames.length) return '<div class="fr-empty">no active frame (program finished)</div>';
    const calls = trace ? callTree(trace).calls : null;
    const rev = s.frames.slice().reverse();
    return rev.map((fr, i) => {
      let st = '';
      if (calls && !fr.test) {
        if (i === 0) st = `<div class="fst run">▶ running · line ${fr.line}</div>`;
        else { const child = rev[i - 1]; const c = child && calls.get(child.cid); st = `<div class="fst wait">⏳ waiting at line ${fr.line}${c ? ' for <b>' + esc(callLabel(c)) + '</b>' : ''}</div>`; }
      }
      return `<div class="frame${i === 0 ? ' cur' : ''}${fr.test ? ' test' : ''}"><div class="fn">${esc(fr.fn)}${fr.self ? ' <span class="muted">this=#' + fr.self + '</span>' : ''}</div>${st}${fr.vars.map(v => `<div class="var"><span class="vn">${esc(v.n)}${v.ref ? '&amp;' : ''}</span><span class="vt">${esc(v.t)}</span><span class="vv${v.v && v.v.u ? ' un' : ''}${v.v && v.v.n ? ' nul' : ''}">${esc(valText(v.v, recs))}</span></div>`).join('') || '<div class="var muted">no locals</div>'}</div>`;
    }).join('');
  }

  // ---------------- recursion: the tree of calls ----------------
  const short = t => t.replace(/→ #\d+ \((.*)\)$/, '→$1').replace(/^→ #(\d+)$/, '→#$1');
  function argText(v, recs) {
    if (!v.v) return '?';
    if (v.v.p !== undefined) { const r = recs.get(v.v.p); const d = r && r.k === 'obj' ? dataOf(r) : null; return d !== null ? d : '#' + v.v.p; }
    if (v.v.r !== undefined) { const r = recs.get(v.v.r); return r && r.k === 'obj' && r.f ? (dataOf(r) !== null ? dataOf(r) : r.c) : 'obj'; }
    return short(valText(v.v, recs));
  }
  function callLabel(c) {
    const a = c.args.join(', ');
    return c.fn + '(' + (a.length > 22 ? a.slice(0, 21) + '…' : a) + ')';
  }
  // every call of a user function: who called it, its arguments, the steps where it starts and returns, its value
  function callTree(trace) {
    if (trace._calls) return trace._calls;
    const calls = new Map(), roots = [];
    let recursive = false; const recFns = new Set();
    trace.forEach((s, k) => {
      const fr = s.frames;
      const seenFn = new Set();
      for (let j = 0; j < fr.length; j++) {
        const f = fr[j];
        if (f.test || f.cid === undefined) continue;
        if (seenFn.has(f.fn)) { recursive = true; recFns.add(f.fn.replace(/^.*::/, '')); }
        seenFn.add(f.fn);
        if (calls.has(f.cid)) continue;
        const recs = new Map(s.recs.map(r => [r.id, r]));
        let pj = j - 1; while (pj >= 0 && fr[pj].test) pj--;
        const parent = pj >= 0 ? fr[pj].cid : null;
        const pv = f.vars.find(v => v.v && v.v.p !== undefined);
        const c = { cid: f.cid, fn: f.fn.replace(/^.*::/, ''), parent, start: k, end: null, ret: null, kids: [], args: f.vars.map(v => argText(v, recs)), ptr: pv ? pv.v.p : (f.vars.some(v => v.ptr && v.v && v.v.n) ? 'null' : null) };
        calls.set(f.cid, c);
        if (parent !== null && calls.has(parent)) calls.get(parent).kids.push(c); else roots.push(c);
      }
      if (s.retFrom) {
        const top = fr[fr.length - 1];
        const c = top && calls.get(top.cid);
        if (c) { c.end = k; c.ret = s.retVal ? short(valText(s.retVal, new Map(s.recs.map(r => [r.id, r])))) : null; }
      }
    });
    trace._calls = { calls, roots, recursive, recFns };
    return trace._calls;
  }
  function topCall(s) { for (let j = s.frames.length - 1; j >= 0; j--) if (!s.frames[j].test && s.frames[j].cid !== undefined) return s.frames[j].cid; return null; }
  // values already returned, painted on the data nodes (for the function that is running now)
  function retBadges(trace, idx) {
    const { calls } = callTree(trace);
    const top = calls.get(topCall(trace[idx]));
    const out = new Map();
    if (!top) return out;
    for (const c of calls.values()) {
      if (c.fn !== top.fn || c.end === null || c.end > idx || c.ret === null || typeof c.ptr !== 'number') continue;
      out.set(c.ptr, c.ret);
    }
    return out;
  }
  function callsSVG(trace, idx) {
    const { calls, roots, recFns } = callTree(trace);
    const s = trace[idx];
    // small utility calls (a non-recursive leaf call that ends within a few steps, e.g. height(t) in AVL) are noise here
    const noise = c => !c.kids.length && !recFns.has(c.fn) && c.end !== null && c.end - c.start <= 3 && c.end < idx;
    const active = new Set(s.frames.filter(f => !f.test).map(f => f.cid));
    const topId = topCall(s);
    // which top-level call to show: the one running now, else the last one that started
    const rootOf = c => { while (c.parent !== null && calls.has(c.parent)) c = calls.get(c.parent); return c; };
    let root = topId !== null ? rootOf(calls.get(topId)) : null;
    if (!root) for (const r of roots) if (r.start <= idx) root = r;
    if (!root) return { svg: '<div class="muted" style="padding:12px">No call has started yet.</div>', n: 0 };
    const onPath = new Set(active);
    let vis = c => c.start <= idx && !noise(c);
    let count = 0; (function cnt(c) { if (!vis(c)) return; count++; c.kids.forEach(cnt); })(root);
    let trimmed = false;
    if (count > 120) { trimmed = true; vis = c => c.start <= idx && !noise(c) && (onPath.has(c.cid) || onPath.has(c.parent) || c === root); }
    // layout: leaves left to right, parents centred over their children
    const pos = new Map(); let leaf = 0, maxD = 0, maxW = 60;
    (function place(c, d) {
      maxD = Math.max(maxD, d);
      maxW = Math.max(maxW, 7.3 * callLabel(c).length + 16);
      const ks = c.kids.filter(vis);
      if (!ks.length) { pos.set(c.cid, { x: leaf++, d }); return; }
      ks.forEach(k => place(k, d + 1));
      pos.set(c.cid, { x: (pos.get(ks[0].cid).x + pos.get(ks[ks.length - 1].cid).x) / 2, d });
    })(root, 0);
    const UW = Math.min(140, maxW + 10), UH = 52, BH = 34, PX = 8, PY = 8;
    const W = Math.max(200, leaf * UW + PX * 2), H = (maxD + 1) * UH + PY * 2;
    const X = p => PX + p.x * UW + UW / 2, Y = p => PY + p.d * UH;
    const parts = [];
    for (const [cid, p] of pos) {
      const c = calls.get(cid); if (c.parent === null || !pos.has(c.parent)) continue;
      const pp = pos.get(c.parent);
      const just = c.end === idx;
      parts.push(`<line class="cedge${just ? ' up' : ''}" x1="${X(pp)}" y1="${Y(pp) + BH}" x2="${X(p)}" y2="${Y(p)}"/>`);
      if (just && c.ret !== null) parts.push(`<text class="cupv" x="${(X(pp) + X(p)) / 2 + 6}" y="${(Y(pp) + BH + Y(p)) / 2}">↑ ${esc(c.ret)}</text>`);
    }
    for (const [cid, p] of pos) {
      const c = calls.get(cid);
      const done = c.end !== null && c.end <= idx;
      const st = cid === topId ? (c.end === idx ? 'ret' : 'run') : done ? 'done' : active.has(cid) ? 'wait' : 'done';
      const lab = callLabel(c), w = Math.min(UW - 8, 7.3 * lab.length + 16);
      const x = X(p) - w / 2, y = Y(p);
      const second = st === 'run' ? '▶ running' : st === 'wait' ? '⏳ waiting' : c.ret !== null ? '= ' + c.ret : 'done';
      parts.push(`<g class="cbox ${st}" data-vgo="${c.start}"><title>${esc(lab)} — click: go to the step where this call starts${c.end !== null ? '; click the value: where it returns' : ''}</title><rect x="${x}" y="${y}" width="${w}" height="${BH}" rx="7"/><text class="cl" x="${X(p)}" y="${y + 14}" text-anchor="middle">${esc(lab)}</text>` +
        `<text class="cv"${c.end !== null ? ` data-vgo="${c.end}"` : ''} x="${X(p)}" y="${y + 28}" text-anchor="middle">${esc(second)}</text></g>`);
    }
    const svg = `<svg class="callsvg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>` + (trimmed ? '<div class="muted" style="font-size:12px;padding:0 10px">Many calls: only the running path and its direct children are shown.</div>' : '');
    return { svg, n: pos.size };
  }

  function padFor(trace, meta) {
    let w = 104, any = false;
    for (const s of trace) for (const c of s.recs) if (c.k === 'obj' && !isNode(meta, c) && !c.own) any = true;
    if (!any) return 28;
    for (const s of trace) for (const c of s.recs) if (c.k === 'obj' && !isNode(meta, c) && !c.own) {
      const fields = (meta[c.c] ? meta[c.c].fields : []).filter(f => !f.cls && !f.arr);
      w = Math.max(w, 22 + 7.2 * ((c.l || c.c).length + c.c.length), ...fields.map(f => 34 + 7.2 * (f.n.length + 6)));
    }
    return w + 44;
  }
  return { layout, render, firstProblem, framesHTML, valText, padFor, callTree, callsSVG, retBadges };
})();

