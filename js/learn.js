// ================= Learn: short interactive lessons (hashing + graphs) =================
// Each lesson = a few short steps. A step has text, an optional player (frames you step through,
// with "Predict" mode: guess the next move before it is shown) and an optional mini check.
const LEARN = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const C = { line: '#9aa3ad', text: '#1d2329', mute: '#6b7480', blue: '#2f6fe0', blueBg: '#e6efff', green: '#2a7d2a', greenBg: '#e3f5e1', orange: '#d9822b', orangeBg: '#fff1e0', red: '#b3261e', redBg: '#fde8e6', grayBg: '#eceef1' };

  // ---------------------------------------------------------------- hashing model (same as the warm-up project)
  const hashStr = s => { let h = 0; for (const ch of s) h = (Math.imul(37, h) + ch.charCodeAt(0)) >>> 0; return h; };
  const hashOf = k => typeof k === 'number' ? Math.abs(k) : hashStr(k);
  const isPrime = n => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
  const nextPrime = n => { while (!isPrime(n)) n++; return n; };

  // frames of linear-probing inserts: [{slots, probe, note, ask}]
  function probeFrames(m, keys, opts = {}) {
    const slots = new Array(m).fill(null).map(() => ({ s: 'E', k: null }));
    const F = [];
    const snap = (probe, note, ask, mark) => F.push({ slots: slots.map(x => Object.assign({}, x)), probe, note, ask, mark });
    snap(-1, `Empty table, capacity m = ${m}. Keys to insert: ${keys.join(', ')}.`);
    for (const k of keys) {
      const h = hashOf(k) % m; let i = h, steps = 0;
      const target = (() => { let j = h; while (slots[j].s === 'A') j = (j + 1) % m; return j; })();
      snap(h, `insert ${k}: home = ${hashOf(k)} % ${m} = <b>${h}</b>.`, opts.predict ? { q: `Which slot will ${k} end up in?`, kind: 'slot', answer: target } : null);
      while (slots[i].s === 'A') { steps++; snap(i, `slot ${i} is taken by ${slots[i].k} → collision, step to ${(i + 1) % m}.`); i = (i + 1) % m; }
      slots[i] = { s: 'A', k };
      snap(i, `slot ${i} is free → ${k} goes here${steps ? ` (${steps} step${steps > 1 ? 's' : ''} from home)` : ''}.`, null, i);
    }
    return F;
  }
  function tableSVG(fr, m, opts = {}) {
    const w = 46, x0 = 8, y0 = 22, W = x0 * 2 + m * w;
    let s = `<svg viewBox="0 0 ${W} 92" class="lsvg" style="max-width:${W * 1.25}px">`;
    for (let i = 0; i < m; i++) {
      const sl = fr.slots[i], x = x0 + i * w;
      const fill = sl.s === 'A' ? (fr.mark === i ? C.greenBg : C.blueBg) : sl.s === 'D' ? C.grayBg : '#fff';
      const isP = fr.probe === i;
      s += `<rect x="${x}" y="${y0}" width="${w - 4}" height="38" rx="4" fill="${fill}" stroke="${isP ? C.orange : C.line}" stroke-width="${isP ? 3 : 1.2}" data-slot="${i}" class="${opts.click ? 'pick' : ''}"/>`;
      s += `<text x="${x + (w - 4) / 2}" y="${y0 + 24}" text-anchor="middle" font-size="13" fill="${sl.s === 'D' ? C.mute : C.text}" pointer-events="none">${sl.s === 'A' ? esc(sl.k) : sl.s === 'D' ? '✕' : ''}</text>`;
      s += `<text x="${x + (w - 4) / 2}" y="${y0 - 7}" text-anchor="middle" font-size="11" fill="${C.mute}">${i}</text>`;
      if (isP) s += `<path d="M${x + (w - 4) / 2} ${y0 + 46} l-6 9 h12z" fill="${C.orange}"/>`;
    }
    return s + '</svg>';
  }

  // ---------------------------------------------------------------- graph model
  // lesson graph (undirected): ids 0..n-1, names, fixed positions
  const G1 = {
    names: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    pos: [[60, 60], [200, 40], [110, 160], [270, 140], [370, 70], [380, 190], [470, 160]],
    edges: [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 5], [2, 3, 8], [3, 4, 3], [5, 6, 2]],
    directed: false,
  };
  const DAG = {
    names: ['PROG101', 'PROG102', 'CALC101', 'DATA201', 'DISC202', 'ALGO301'],
    pos: [[70, 50], [70, 150], [250, 50], [250, 150], [430, 50], [430, 150]],
    edges: [[0, 1, 1], [1, 3, 1], [2, 4, 1], [3, 5, 1], [4, 5, 1]],
    directed: true,
  };
  const adjOf = g => { const a = g.names.map(() => []); for (const [u, v, w] of g.edges) { a[u].push({ to: v, w }); if (!g.directed && u !== v) a[v].push({ to: u, w }); } return a; };
  function graphSVG(g, st = {}) {
    const R = g.names[0].length > 2 ? 30 : 17;
    let s = `<svg viewBox="0 0 520 ${st.h || 220}" class="lsvg gsvg"><defs><marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${C.line}"/></marker></defs>`;
    for (const [u, v, w] of g.edges) {
      const [x1, y1] = g.pos[u], [x2, y2] = g.pos[v];
      const hot = st.hotEdge && ((st.hotEdge[0] === u && st.hotEdge[1] === v) || (!g.directed && st.hotEdge[0] === v && st.hotEdge[1] === u));
      const tree = st.treeEdges && st.treeEdges.some(e => (e[0] === u && e[1] === v) || (!g.directed && e[0] === v && e[1] === u));
      const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      const ax = x1 + ux * R, ay = y1 + uy * R, bx = x2 - ux * (R + (g.directed ? 3 : 0)), by = y2 - uy * (R + (g.directed ? 3 : 0));
      s += `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${hot ? C.orange : tree ? C.green : C.line}" stroke-width="${hot ? 4 : tree ? 3.5 : 1.8}"${g.directed ? ' marker-end="url(#arw)"' : ''}/>`;
      if (!st.noW && !g.directed) s += `<text x="${(x1 + x2) / 2 + uy * 11}" y="${(y1 + y2) / 2 - ux * 11 + 4}" text-anchor="middle" font-size="12" fill="${C.mute}">${w}</text>`;
    }
    g.names.forEach((nm, i) => {
      const [x, y] = g.pos[i], c = (st.color || {})[i] || 'white';
      const fill = { white: '#fff', gray: C.orangeBg, black: C.greenBg, cur: C.orange, pick: '#fff' }[c] || '#fff';
      s += `<circle cx="${x}" cy="${y}" r="${R}" fill="${fill}" stroke="${c === 'cur' ? C.orange : c === 'black' ? C.green : c === 'gray' ? C.orange : C.text}" stroke-width="${c === 'white' ? 1.5 : 2.5}" data-v="${i}" class="${st.click ? 'pick' : ''}"/>`;
      s += `<text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="${R > 20 ? 11 : 14}" font-weight="600" fill="${c === 'cur' ? '#fff' : C.text}" pointer-events="none">${esc(nm)}</text>`;
      const lab = (st.label || {})[i];
      if (lab !== undefined && lab !== null) s += `<text x="${x}" y="${y - R - 6}" text-anchor="middle" font-size="12" font-weight="700" fill="${C.blue}">${esc(lab)}</text>`;
    });
    return s + '</svg>';
  }
  const strip = (title, items, names) => `<div class="lstrip"><span class="lsl">${title}</span>${items.length ? items.map(x => `<span class="lsi">${esc(names ? names[x] : x)}</span>`).join('') : '<span class="lsmute">empty</span>'}</div>`;

  function bfsFrames(g, s, predict) {
    const A = adjOf(g), n = g.names.length, dist = new Array(n).fill(null), color = {}, F = [];
    const q = [s]; dist[s] = 0; color[s] = 'gray'; const tree = [];
    const snap = (note, cur, hot, ask) => F.push({ html: graphSVG(g, { color: Object.assign({}, color, cur !== undefined ? { [cur]: 'cur' } : {}), label: Object.fromEntries(dist.map((d, i) => [i, d === null ? null : 'd=' + d])), hotEdge: hot, treeEdges: tree.slice() }) + strip('queue (front → back)', q.slice(), g.names), note, ask });
    snap(`Start: push ${g.names[s]}, mark it seen, dist = 0.`);
    const order = [];
    while (q.length) {
      const u = q[0];
      snap(`Pop the FRONT of the queue.`, undefined, null, predict ? { q: 'Which vertex is popped now?', kind: 'vertex', answer: u } : null);
      q.shift(); order.push(u); color[u] = 'black';
      snap(`pop ${g.names[u]} → visit it (order so far: ${order.map(i => g.names[i]).join(' ')}). Now look at its neighbours in adjacency-list order.`, u);
      for (const e of A[u]) {
        if (dist[e.to] === null) { dist[e.to] = dist[u] + 1; color[e.to] = 'gray'; q.push(e.to); tree.push([u, e.to]); snap(`${g.names[e.to]} not seen yet → seen, dist = ${dist[u]} + 1 = ${dist[e.to]}, push it.`, u, [u, e.to]); }
        else snap(`${g.names[e.to]} already seen → skip.`, u, [u, e.to]);
      }
    }
    snap(`Queue empty → done. BFS order: <b>${order.map(i => g.names[i]).join(' ')}</b>. Vertices never reached (${g.names.filter((x, i) => dist[i] === null).join(', ') || 'none'}) are in another component. The green edges are the BFS tree: each dist = fewest edges from ${g.names[s]}.`);
    return F;
  }
  function dfsFrames(g, s) {
    const A = adjOf(g), n = g.names.length, color = {}, F = [], stack = [], order = [], tree = [];
    let comp = 0;
    const snap = (note, cur, hot) => F.push({ html: graphSVG(g, { color: Object.assign({}, color, cur !== undefined ? { [cur]: 'cur' } : {}), label: Object.fromEntries(order.map((v, k) => [v, '#' + (k + 1)])), hotEdge: hot, treeEdges: tree.slice() }) + strip('call stack (bottom → top)', stack.slice(), g.names), note });
    function dfs(u, from) {
      stack.push(u); color[u] = 'gray'; order.push(u);
      snap(`dfs(${g.names[u]}): mark seen, visit it (#${order.length}).`, u, from !== undefined ? [from, u] : null);
      for (const e of A[u]) {
        if (!color[e.to]) { tree.push([u, e.to]); snap(`${g.names[e.to]} not seen → go DEEPER: call dfs(${g.names[e.to]}).`, u, [u, e.to]); dfs(e.to, u); snap(`back in dfs(${g.names[u]}), continue with its next neighbour.`, u); }
        else snap(`${g.names[e.to]} already seen → skip.`, u, [u, e.to]);
      }
      color[u] = 'black'; stack.pop();
      snap(`dfs(${g.names[u]}) has no more neighbours → return.`);
    }
    const starts = [s].concat(g.names.map((x, i) => i).filter(i => i !== s));
    for (const v of starts) if (!color[v]) { comp++; snap(`Outer loop: ${g.names[v]} is not seen → component #${comp} starts here.`); dfs(v); }
    snap(`Every vertex is seen. The outer loop started <b>${comp}</b> searches → <b>${comp} connected components</b>. DFS order: ${order.map(i => g.names[i]).join(' ')}.`);
    return F;
  }
  function dijkstraFrames(g, s, predict) {
    const A = adjOf(g), n = g.names.length, INF = Infinity, dist = new Array(n).fill(INF), done = new Array(n).fill(false), prev = new Array(n).fill(-1), F = [];
    dist[s] = 0;
    const table = () => `<table class="ltab"><tr><th>vertex</th>${g.names.map((x, i) => `<th class="${done[i] ? 'ldone' : ''}">${x}</th>`).join('')}</tr><tr><td>dist</td>${dist.map((d, i) => `<td class="${done[i] ? 'ldone' : ''}">${d === INF ? '∞' : d}</td>`).join('')}</tr><tr><td>prev</td>${prev.map((p, i) => `<td class="${done[i] ? 'ldone' : ''}">${p < 0 ? '–' : g.names[p]}</td>`).join('')}</tr></table>`;
    const tree = () => prev.map((p, i) => p >= 0 ? [p, i] : null).filter(Boolean);
    const snap = (note, cur, hot, ask) => F.push({ html: graphSVG(g, { color: Object.assign({}, Object.fromEntries(done.map((d, i) => [i, d ? 'black' : dist[i] < INF ? 'gray' : 'white'])), cur !== undefined ? { [cur]: 'cur' } : {}), label: Object.fromEntries(dist.map((d, i) => [i, d === INF ? '∞' : d])), hotEdge: hot, treeEdges: tree() }) + table(), note, ask });
    snap(`dist[${g.names[s]}] = 0, every other dist = ∞. Nothing is finished yet.`);
    for (;;) {
      let u = -1; for (let v = 0; v < n; v++) if (!done[v] && dist[v] < INF && (u < 0 || dist[v] < dist[u])) u = v;
      if (u < 0) break;
      snap(`Pick the unfinished vertex with the SMALLEST dist.`, undefined, null, predict ? { q: 'Which vertex is picked (finished) now?', kind: 'vertex', answer: u } : null);
      done[u] = true;
      snap(`${g.names[u]} (dist ${dist[u]}) is finished: no shorter path to it can appear later, because every other path is already at least ${dist[u]} long. Relax its edges.`, u);
      for (const e of A[u]) {
        if (done[e.to]) { snap(`${g.names[e.to]} is finished → skip.`, u, [u, e.to]); continue; }
        const nd = dist[u] + e.w;
        if (nd < dist[e.to]) { const old = dist[e.to]; dist[e.to] = nd; prev[e.to] = u; snap(`relax ${g.names[u]}→${g.names[e.to]}: ${dist[u]} + ${e.w} = ${nd} < ${old === INF ? '∞' : old} → dist[${g.names[e.to]}] = ${nd}, prev = ${g.names[u]}.`, u, [u, e.to]); }
        else snap(`relax ${g.names[u]}→${g.names[e.to]}: ${dist[u]} + ${e.w} = ${nd} ≥ ${dist[e.to]} → no change.`, u, [u, e.to]);
      }
    }
    snap(`No reachable unfinished vertex left → done. Unreachable vertices keep ∞ (return −1). Follow prev back from any vertex to get its shortest path.`);
    return F;
  }
  function topoFrames(g, predict) {
    const A = adjOf(g), n = g.names.length, inn = new Array(n).fill(0), F = [], out = [];
    for (const [u, v] of g.edges) inn[v]++;
    const q = []; for (let i = 0; i < n; i++) if (inn[i] === 0) q.push(i);
    const color = {};
    const snap = (note, cur, hot, ask) => F.push({ html: graphSVG(g, { h: 210, color: Object.assign({}, Object.fromEntries(out.map(v => [v, 'black'])), Object.fromEntries(q.map(v => [v, 'gray'])), cur !== undefined ? { [cur]: 'cur' } : {}), label: Object.fromEntries(inn.map((d, i) => [i, out.includes(i) ? null : 'in=' + d])), hotEdge: hot }) + strip('queue', q.slice(), g.names) + strip('output', out.slice(), g.names), note, ask });
    snap(`Count the arrows INTO each course (in-degree). Courses with in = 0 need nothing first → into the queue, in id order.`);
    while (q.length) {
      const u = q[0];
      snap(`Pop the front of the queue and append it to the output.`, undefined, null, predict ? { q: 'Which course is output next?', kind: 'vertex', answer: u } : null);
      q.shift(); out.push(u);
      snap(`output ${g.names[u]}. Its arrows are now "done": decrease the in-degree of every course it points to.`, u);
      for (const e of A[u]) { inn[e.to]--; if (inn[e.to] === 0) { q.push(e.to); snap(`${g.names[e.to]}: in drops to 0 → all its prerequisites are out → push it.`, u, [u, e.to]); } else snap(`${g.names[e.to]}: in drops to ${inn[e.to]} — it still waits for something.`, u, [u, e.to]); }
    }
    snap(out.length === n ? `All ${n} courses came out: <b>${out.map(i => g.names[i]).join(' → ')}</b> is a valid order. If some course never reached in = 0, the prerequisites contain a <b>cycle</b> and there is no order (return an empty vector).` : 'A cycle: some courses never reached in-degree 0.');
    return F;
  }

  // ---------------------------------------------------------------- chaining
  function chainSVG(m, keys) {
    const B = Array.from({ length: m }, () => []); for (const k of keys) B[hashOf(k) % m].push(k);
    const h = 30 + Math.max(...B.map(b => b.length), 1) * 0 + m * 0; let s = `<svg viewBox="0 0 520 ${m * 34 + 10}" class="lsvg">`;
    B.forEach((b, i) => {
      const y = 6 + i * 34;
      s += `<text x="18" y="${y + 19}" text-anchor="end" font-size="11" fill="${C.mute}">${i}</text><rect x="24" y="${y}" width="34" height="26" rx="3" fill="${b.length ? C.blueBg : '#fff'}" stroke="${C.line}"/>`;
      b.forEach((k, j) => { const x = 86 + j * 74; s += `<line x1="${j ? x - 20 : 58}" y1="${y + 13}" x2="${x}" y2="${y + 13}" stroke="${C.line}" marker-end="url(#arw2)"/><rect x="${x}" y="${y}" width="54" height="26" rx="13" fill="#fff" stroke="${C.blue}"/><text x="${x + 27}" y="${y + 17}" text-anchor="middle" font-size="12">${esc(k)}</text>`; });
    });
    return s.replace('<svg ', '<svg ') + `<defs><marker id="arw2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="${C.line}"/></marker></defs></svg>`;
  }

  // ---------------------------------------------------------------- code beside the pictures
  // lines: the C++ that runs; map: [regex on the frame's note, line indexes, wrong?] — first match wins
  const CODE = {
    put: { title: 'put(key, value) — Part A of W1', lines: [
      'int i = home(key);           // hashOf(key) % m',
      'while (table[i].state == ACTIVE)',
      '    i = (i + 1) % m;         // taken: next slot',
      'table[i].key = key;  table[i].value = value;',
      'table[i].state = ACTIVE;  count++;'],
      map: [[/home = /, [0]], [/collision/, [1, 2]], [/is free/, [3, 4]]] },
    find: { title: 'findSlot(key) — Part B of W1', lines: [
      'int i = home(key);',
      'for (int p = 0; p < m; p++) {',
      '    if (table[i].state == EMPTY) return -1;',
      '    if (table[i].state == ACTIVE && table[i].key == key) return i;',
      '    i = (i + 1) % m;         // another key or DELETED',
      '}',
      'return -1;'],
      map: [[/home = /, [0, 1]], [/is EMPTY/, [2]], [/found/, [3]], [/→ next/, [4]]] },
    del: { title: 'remove(16), then find(27)', lines: [
      '// remove(16): i = findSlot(16) = 6',
      'table[i].state = EMPTY;      // ✗ cuts the chain',
      'table[i].state = DELETED;    // ✓ a tombstone',
      'count--;',
      '// find(27): the walk of findSlot',
      'if (table[i].state == EMPTY) return -1;',
      'if (table[i].state == ACTIVE && table[i].key == key) return i;',
      'i = (i + 1) % m;             // DELETED: keep going'],
      map: [[/all have home/, [0]], [/Wrong:/, [1], 1], [/is not there/, [5], 1], [/Right:/, [2, 3]], [/holds 5 → next/, [6, 7]], [/is DELETED/, [7]], [/holds 27 → found/, [6]]] },
    bfs: { title: 'bfsOrder(start) — W4 Part A', lines: [
      'vector<bool> seen(n, false);  queue<int> q;',
      'q.push(s);  seen[s] = true;',
      'while (!q.empty()) {',
      '    int u = q.front();  q.pop();',
      '    order.push_back(names[u]);',
      '    for (size_t i = 0; i < adj[u].size(); i++) {',
      '        int v = adj[u][i].to;',
      '        if (!seen[v]) {',
      '            seen[v] = true;  q.push(v);   // mark on PUSH',
      '        }',
      '    }',
      '}'],
      map: [[/^Start/, [0, 1]], [/^Pop the FRONT/, [2, 3]], [/^pop /, [3, 4]], [/not seen yet/, [5, 6, 7, 8]], [/already seen/, [5, 6, 7]], [/^Queue empty/, [2]]] },
    dfs: { title: 'dfs(u) + componentCount() — W5', lines: [
      'void dfs(int u, vector<bool> &seen, vector<string> &order) {',
      '    seen[u] = true;  order.push_back(names[u]);',
      '    for (size_t i = 0; i < adj[u].size(); i++)',
      '        if (!seen[adj[u][i].to]) dfs(adj[u][i].to, seen, order);',
      '}',
      '// componentCount():',
      'for (int v = 0; v < n; v++)',
      '    if (!seen[v]) { count++; dfs(v, seen, order); }'],
      map: [[/: mark seen/, [0, 1]], [/go DEEPER/, [2, 3]], [/^back in dfs/, [2]], [/already seen/, [3]], [/no more neighbours/, [4]], [/^Outer loop/, [6, 7]], [/^Every vertex/, [6]]] },
    dij: { title: 'shortestDistance(from, to) — W6 Part B', lines: [
      'dist[s] = 0;     // every other dist = INT_MAX, done[] = false',
      'while (true) {',
      '    int u = -1;   // the closest unfinished vertex',
      '    for (int v = 0; v < n; v++)',
      '        if (!done[v] && dist[v] != INT_MAX && (u == -1 || dist[v] < dist[u])) u = v;',
      '    if (u == -1) break;',
      '    done[u] = true;',
      '    for (size_t i = 0; i < adj[u].size(); i++) {',
      '        int v = adj[u][i].to, w = adj[u][i].weight;',
      '        if (!done[v] && dist[u] + w < dist[v]) dist[v] = dist[u] + w;',
      '    }',
      '}'],
      map: [[/every other dist/, [0]], [/^Pick the unfinished/, [2, 3, 4]], [/is finished → skip/, [7, 8, 9]], [/is finished:/, [5, 6]], [/no change/, [8, 9]], [/→ dist\[/, [8, 9]], [/^No reachable/, [5]]] },
    topo: { title: 'topologicalOrder() — W7 Part B (Kahn)', lines: [
      'vector<int> in = inDegrees();  queue<int> q;',
      'for (int v = 0; v < n; v++) if (in[v] == 0) q.push(v);',
      'while (!q.empty()) {',
      '    int u = q.front();  q.pop();',
      '    order.push_back(names[u]);',
      '    for (size_t i = 0; i < adj[u].size(); i++)',
      '        if (--in[adj[u][i].to] == 0) q.push(adj[u][i].to);',
      '}',
      'if ((int)order.size() != n) return vector<string>();   // a cycle'],
      map: [[/^Count the arrows/, [0, 1]], [/^Pop the front/, [2, 3]], [/^output /, [3, 4]], [/in drops to/, [5, 6]], [/came out|A cycle/, [8]]] },
  };
  function codePanel(code, note) {
    const plain = String(note || '').replace(/<[^>]+>/g, '');
    let hit = null; for (const m of code.map) if (m[0].test(plain)) { hit = m; break; }
    const on = hit ? new Set(hit[1]) : new Set(), cls = hit && hit[2] ? 'bad' : 'on';
    return `<div class="lcode" aria-label="the C++ code of this step"><div class="lch">${esc(code.title)}${hit && hit[2] ? ' — <span style="color:#b3261e">the wrong line</span>' : ''}</div>${code.lines.map((l, i) => `<span class="lcl${on.has(i) ? ' ' + cls : ''}${/^\s*\/\//.test(l) ? ' cm' : ''}">${esc(l)}</span>`).join('')}</div>`;
  }

  // ---------------------------------------------------------------- lessons
  const L = [
    { id: 'h', title: 'Hashing', blurb: 'Find a key in O(1) on average by computing where it lives.', steps: [
      { t: 'The idea: compute the index', body: `<p>An array finds element <i>i</i> instantly — if you know <i>i</i>. A <b>hash table</b> computes the index from the key itself:</p><pre>index = hashOf(key) % capacity</pre><p><code>hashOf</code> turns any key into a big number (an <code>int</code> key is its own hash; a <code>string</code> uses <code>h = 37·h + ch</code> for every character, in <code>unsigned int</code> so it wraps around). <code>% capacity</code> folds it into the table. Capacities are <b>prime</b> numbers so keys spread evenly.</p><p>Try it — this uses exactly the hash of the warm-up project:</p>`, tool: 'hashcalc',
        check: { q: 'Table capacity 11. Which slot is the home of the int key 27?', a: ['5'], why: '27 % 11 = 5 (27 = 2·11 + 5).' } },
      { t: 'Collisions → linear probing', body: `<p>Two keys can have the same home: a <b>collision</b>. <b>Linear probing</b>: if the home slot is taken, try the next one, then the next (wrapping around at the end) until a free slot appears.</p><p>Step through it. Turn on <b>Predict</b> to guess each final slot before it is shown.</p>`, player: () => probeFrames(11, [5, 16, 27, 6, 38, 10], { predict: true }), kind: 'table', code: 'put', m: 11,
        check: { q: 'Same table (5, 16, 27, 6, 38, 10 inserted, capacity 11). Insert 49: which slot does it end up in?', a: ['0'], why: 'home 49 % 11 = 5 → slots 5, 6, 7, 8, 9, 10 are all taken → wrap around: (10 + 1) % 11 = 0 is free.' } },
      { t: 'Find: walk until you hit EMPTY', body: `<p><code>find(key)</code> walks the <b>same path</b> insert took: start at the home slot, step +1.</p><ul><li>slot holds the key → <b>found</b>;</li><li>slot is <b>EMPTY</b> (never used) → the key is <b>not in the table</b>: insert would have stopped here, so the key cannot be further on;</li><li>anything else → keep walking.</li></ul><p>A miss can cost many steps when keys form a long run (a <b>cluster</b>) — that is why we keep the table at most half full.</p>`, player: () => { const F = probeFrames(11, [5, 16, 27, 6], {}); const last = F[F.length - 1]; const out = [Object.assign({}, last, { probe: -1, note: 'Table after inserting 5, 16, 27, 6. Now find(27) and find(60).', mark: -1 })]; const walk = (k) => { let i = hashOf(k) % 11; out.push(Object.assign({}, last, { probe: i, mark: -1, note: `find(${k}): home = ${k} % 11 = ${i}.` })); for (;;) { const sl = last.slots[i]; if (sl.s === 'E') { out.push(Object.assign({}, last, { probe: i, mark: -1, note: `slot ${i} is EMPTY → ${k} is <b>not</b> in the table.` })); return; } if (sl.k === k) { out.push(Object.assign({}, last, { probe: i, mark: i, note: `slot ${i} holds ${k} → <b>found</b>.` })); return; } out.push(Object.assign({}, last, { probe: i, mark: -1, note: `slot ${i} holds ${sl.k}, not ${k} → next.` })); i = (i + 1) % 11; } }; walk(27); walk(60); return out; }, kind: 'table', code: 'find', m: 11,
        check: { q: 'In that table (5, 16, 27, 6 in slots 5–8), how many slots does find(60) look at? (60 % 11 = 5)', a: ['5'], why: 'slots 5, 6, 7, 8 are full, slot 9 is EMPTY: 5 slots.' } },
      { t: 'Delete: leave a tombstone (DELETED)', body: `<p>If <code>remove</code> made a slot <b>EMPTY</b>, every key that had walked <i>past</i> that slot would become unfindable: <code>find</code> stops at the first EMPTY.</p><p>So remove marks the slot <b>DELETED</b> (a tombstone ✕): <code>find</code> walks over it, <code>insert</code> may reuse it. Rehashing finally throws the tombstones away.</p>`, player: () => { const F = probeFrames(11, [5, 16, 27], {}); const base = F[F.length - 1]; const del = base.slots.map(x => Object.assign({}, x)); del[6] = { s: 'D', k: null }; const bad = base.slots.map(x => Object.assign({}, x)); bad[6] = { s: 'E', k: null }; return [Object.assign({}, base, { probe: -1, mark: -1, note: '5, 16, 27 all have home 5 → slots 5, 6, 7.' }), { slots: bad, probe: 6, mark: -1, note: '<b>Wrong:</b> remove(16) writes EMPTY at 6.' }, { slots: bad, probe: 5, mark: -1, note: 'find(27): home 5 holds 5 → next…' }, { slots: bad, probe: 6, mark: -1, note: '…slot 6 is EMPTY → "27 is not there". <b>Lost</b>, although 27 sits in slot 7!' }, { slots: del, probe: 6, mark: -1, note: '<b>Right:</b> remove(16) writes DELETED (✕) at 6.' }, { slots: del, probe: 6, mark: -1, note: 'find(27): 5 → 6 is DELETED: keep walking…' }, { slots: del, probe: 7, mark: 7, note: '…slot 7 holds 27 → found.' }]; }, kind: 'table', code: 'del', m: 11,
        check: { q: 'find() reaches a DELETED slot. What does it do? (stop / continue)', a: ['continue', 'keep going', 'next', 'go on'], why: 'A DELETED slot may have keys after it in the probe chain, so find continues. Only EMPTY ends a search.' } },
      { t: 'Load factor and rehash', body: `<p><b>Load factor</b> λ = entries / capacity. With linear probing, searches stay short only while λ ≤ ½, so before an insert that would pass that, the table <b>rehashes</b>:</p><ol><li>keep the old array;</li><li>new capacity = <code>nextPrime(2 × old)</code>, all slots EMPTY;</li><li><b>re-insert</b> every ACTIVE key with <code>put</code> — never copy slot i to slot i: <code>key % capacity</code> changes when capacity changes;</li><li>DELETED slots are simply not copied.</li></ol><p>One rehash costs O(n), but it happens rarely, so insert is still O(1) on average.</p>`,
        check: { q: 'A table of capacity 11 rehashes. What is the new capacity?', a: ['23'], why: '2 × 11 = 22 → the next prime is 23.' } },
      { t: 'Separate chaining (the other way)', body: `<p>Instead of probing, every slot (bucket) holds a <b>list</b> of all keys with that home: <code>vector&lt;list&lt;pair&lt;K,V&gt;&gt;&gt;</code>. Insert = push into the bucket\'s list; find / remove = search that one list. No tombstones needed. Usually rehash when λ &gt; 1.</p><p>Keys 5, 16, 27, 6, 38, 10, 21 in 11 buckets:</p>${chainSVG(11, [5, 16, 27, 6, 38, 10, 21])}`,
        check: { q: 'Chaining, 11 buckets, keys above. How many keys are in bucket 5?', a: ['4'], why: '5, 16, 27 and 38 all have 5 as home (38 % 11 = 5).' }, go: ['proj-chain', 'proj-hash1'] },
    ] },
    { id: 'g', title: 'Graphs', blurb: 'Vertices and edges, then four classic algorithms: BFS, DFS, Dijkstra, topological sort.', steps: [
      { t: 'Vertices, edges, adjacency list', body: `<p>A <b>graph</b> is a set of <b>vertices</b> and <b>edges</b> between them. Undirected: an edge goes both ways (metro lines). Directed: an arrow (prerequisites). An edge may have a <b>weight</b> (minutes).</p><p>In code each vertex gets an id 0, 1, 2… and <code>adj[u]</code> lists the edges leaving u (an <b>adjacency list</b>). An undirected edge u–v is stored twice: in <code>adj[u]</code> and in <code>adj[v]</code>. The <b>degree</b> of u = <code>adj[u].size()</code>.</p>${graphSVG(G1)}<pre>${adjOf(G1).map((l, u) => `adj[${u}] ${G1.names[u]}: ${l.map(e => `${G1.names[e.to]}(${e.w})`).join(' ')}`).join('\n')}</pre><p>In the warm-up project, names are turned into ids by a <code>HashTable&lt;string,int&gt;</code> — that is how the two topics meet.</p>`,
        check: { q: 'What is the degree of D in this graph?', a: ['3'], why: 'D touches B, C and E.' } },
      { t: 'BFS: closest first, with a queue', body: `<p><b>Breadth-first search</b> visits the start, then everything 1 edge away, then 2 edges away… A <code>queue</code> keeps the order. Mark a vertex seen when you <b>push</b> it, so it is never pushed twice. <code>dist[v] = dist[u] + 1</code> gives the <b>fewest edges</b> from the start (weights ignored).</p><p>Turn on <b>Predict</b> and say which vertex leaves the queue each time.</p>`, player: () => bfsFrames(G1, 0, true), kind: 'graph', code: 'bfs', g: G1,
        check: { q: 'BFS from A in this graph: write the visiting order (letters, no spaces).', a: ['ABCDE', 'A B C D E'], why: 'adj[A] lists B then C (the order the edges were added): pop A → push B, C; pop B → push D (A, C already seen); pop C → nothing new; pop D → push E; pop E. Weights do not matter for BFS.' }, go: ['proj-bfs'] },
      { t: 'DFS and connected components', body: `<p><b>Depth-first search</b> goes as deep as possible first: visit u, then recursively visit its first unseen neighbour, and so on; it comes back (returns) only when a vertex has no unseen neighbour left. The recursion itself is the stack.</p><p><b>Components:</b> loop over every vertex; each one that is still unseen starts a new search — count those starts.</p>`, player: () => dfsFrames(G1, 0), kind: 'graph', code: 'dfs', g: G1,
        check: { q: 'How many connected components does this graph have?', a: ['2'], why: '{A, B, C, D, E} and {F, G}.' }, go: ['proj-components'] },
      { t: 'Dijkstra: the fastest path', body: `<p>With weights, fewest edges ≠ fastest. <b>Dijkstra</b> (weights ≥ 0): keep <code>dist[]</code> (∞ at first, 0 at the start). Repeat: take the <b>unfinished vertex with the smallest dist</b>, mark it finished, and <b>relax</b> each edge u→v: if <code>dist[u] + w &lt; dist[v]</code>, improve dist[v] (and remember prev[v] = u for the path).</p><p>Simple version: find the minimum with a loop, O(V²). With <code>priority_queue</code>: O(E log V). Turn on <b>Predict</b> and choose the vertex to finish each round.</p>`, player: () => dijkstraFrames(G1, 0, true), kind: 'graph', code: 'dij', g: G1,
        check: { q: 'Shortest distance from A to D in this graph?', a: ['8'], why: 'A→C (1) → B (2) → D (5) = 8. The direct A→B→D is 9, A→C→D is 9.' }, go: ['proj-dijkstra'] },
      { t: 'Topological sort (directed, no cycles)', body: `<p>Prerequisites form a <b>directed</b> graph: pre → course. A <b>topological order</b> lists every course after all its prerequisites. <b>Kahn\'s algorithm:</b> in-degree = number of arrows into a vertex. Put all in-degree-0 vertices in a queue. Pop u, output it, and decrease the in-degree of everything u points to; push a vertex when it reaches 0. If not every vertex comes out, there is a <b>cycle</b>.</p>`, player: () => topoFrames(DAG, true), kind: 'graph', code: 'topo', g: DAG,
        check: { q: 'In this plan, what is the minimum number of semesters (longest chain of courses)?', a: ['4'], why: 'PROG101 → PROG102 → DATA201 → ALGO301: four courses in a chain, so four semesters.' }, go: ['proj-topo'] },
      { t: 'Cheat sheet', body: `<table class="ltab big"><tr><th>task</th><th>tool</th><th>cost</th></tr><tr><td>fewest edges, visit by distance</td><td>BFS + queue</td><td>O(V + E)</td></tr><tr><td>reach everything, components, cycles</td><td>DFS (recursion)</td><td>O(V + E)</td></tr><tr><td>fastest path, weights ≥ 0</td><td>Dijkstra</td><td>O(V²) or O(E log V)</td></tr><tr><td>order with prerequisites</td><td>Kahn (in-degree + queue)</td><td>O(V + E)</td></tr><tr><td>find / insert by key</td><td>hash table</td><td>O(1) average, O(n) worst</td></tr></table><p><b>Traps:</b> marking seen at pop instead of push (BFS pushes twice); forgetting the outer loop (only one component counted); dist overflow (INT_MAX + w); writing EMPTY on delete; copying slots on rehash instead of re-inserting.</p>` },
    ] },
  ];

  // ---------------------------------------------------------------- UI
  let st = { les: 0, step: 0, fr: 0, frames: null, predict: true, answered: false, onGo: null };
  const store = { get: (k, d) => { try { const v = localStorage.getItem('nodewise:learn-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('nodewise:learn-' + k, JSON.stringify(v)); } catch (e) { } } };
  function frameHTML(stp) {
    const F = st.frames; if (!F) return '';
    const f = F[st.fr];
    const vis = stp.kind === 'table' ? tableSVG(f, stp.m, { click: f.ask && st.predict && !st.answered }) : (f.ask && st.predict && !st.answered ? f.html.replace(/class="lsvg gsvg"/, 'class="lsvg gsvg asking"').replace(/class=""/g, 'class="pick"') : f.html);
    const asking = f.ask && st.predict && !st.answered;
    const side = stp.code && CODE[stp.code] ? codePanel(CODE[stp.code], f.note) : '';
    return (side ? '<div class="lpc">' : '') + `<div class="lplayer">${vis}<div class="lnote">${asking ? `<b>Your turn:</b> ${esc(f.ask.q)} <span class="muted">(click it in the picture)</span>` : f.note}</div><div class="lctl"><button type="button" class="sbtn" data-l="first">⏮</button><button type="button" class="sbtn" data-l="prev">◀ Back</button><span class="lpos">${st.fr + 1} / ${F.length}</span><button type="button" class="sbtn lnext" data-l="next"${asking ? ' disabled' : ''}>Next ▶</button><button type="button" class="sbtn" data-l="last"${asking ? ' disabled' : ''}>⏭</button><label class="lpred"><input type="checkbox" data-l="pred"${st.predict ? ' checked' : ''}> Predict</label><span class="lfb" id="lfb"></span></div></div>` + (side ? side + '</div>' : '');
  }
  function render(box) {
    const les = L[st.les], stp = les.steps[st.step];
    const done = store.get('done', {});
    let h = `<div class="learn"><div class="lnav">${L.map((l, i) => `<button type="button" class="ltab${i === st.les ? ' on' : ''}" data-les="${i}">${l.title}</button>`).join('')}<span class="muted lbl2">${esc(les.blurb)}</span></div>`;
    h += `<div class="lsteps">${les.steps.map((s, i) => `<button type="button" class="lstep${i === st.step ? ' on' : ''}${done[les.id + i] ? ' ok' : ''}" data-step="${i}" title="${esc(s.t)}">${i + 1}</button>`).join('')}</div>`;
    h += `<h3>${st.step + 1}. ${esc(stp.t)}</h3><div class="lbody">${stp.body}</div>`;
    if (stp.tool === 'hashcalc') h += `<div class="lcalc"><input id="lh-key" value="ankara" aria-label="key"> capacity <input id="lh-m" value="11" size="4" aria-label="capacity"> <span id="lh-out"></span></div>`;
    if (stp.player) h += frameHTML(stp);
    if (stp.check) h += `<div class="lcheck"><b>Check:</b> ${esc(stp.check.q)}<div><input id="lc-in" autocomplete="off" aria-label="your answer"> <button type="button" class="sbtn" data-l="check">Check</button> <span id="lc-msg"></span></div></div>`;
    h += `<div class="lfoot"><button type="button" class="sbtn" data-l="sprev"${st.step === 0 && st.les === 0 ? ' disabled' : ''}>◀ Previous step</button>${(stp.go || []).map(id => `<button type="button" class="sbtn lgo" data-go="${id}">Go to the question: ${esc(id.replace('proj-', ''))} ▶</button>`).join('')}<button type="button" class="sbtn" data-l="snext">Next step ▶</button></div></div>`;
    box.innerHTML = h;
    if (stp.tool === 'hashcalc') calc();
  }
  function calc() {
    const k = document.getElementById('lh-key'), m = document.getElementById('lh-m'), o = document.getElementById('lh-out'); if (!k) return;
    const raw = k.value, cap = Math.max(1, parseInt(m.value, 10) || 11), key = /^-?\d+$/.test(raw.trim()) ? +raw.trim() : raw;
    const h = hashOf(key);
    o.innerHTML = `hashOf = <b>${h}</b> → ${h} % ${cap} = <b>${h % cap}</b>${isPrime(cap) ? '' : ` <span class="muted">(${cap} is not prime; the table would use ${nextPrime(cap)})</span>`}`;
  }
  function loadFrames() { const stp = L[st.les].steps[st.step]; st.frames = stp.player ? stp.player() : null; st.fr = 0; st.answered = false; }
  function open(modal, which, onGo) {
    st.onGo = onGo;
    if (which !== undefined) { const [w, sn] = String(which).split(':'); const i = L.findIndex(l => l.id === w); if (i >= 0) { st.les = i; st.step = Math.min(+(sn || 0), L[i].steps.length - 1); } }
    else { const sv = store.get('pos', null); if (sv) { st.les = sv[0] || 0; st.step = Math.min(sv[1] || 0, L[st.les].steps.length - 1); } }
    st.predict = store.get('predict', true);
    loadFrames();
    const t = modal.querySelector('#modal-t'), b = modal.querySelector('#modal-b');
    t.textContent = 'Learn — short lessons with step-by-step pictures';
    modal.classList.add('wide'); modal.hidden = false;
    render(b);
    if (!b.dataset.lwired) { b.dataset.lwired = '1'; wire(b, modal); }
  }
  function wire(b, modal) {
    b.addEventListener('input', e => { if (e.target.id === 'lh-key' || e.target.id === 'lh-m') calc(); });
    b.addEventListener('keydown', e => { if (e.target.id === 'lc-in' && e.key === 'Enter') { e.preventDefault(); b.querySelector('[data-l="check"]').click(); } });
    b.addEventListener('click', e => {
      if (!b.querySelector('.learn')) return;
      const stp = L[st.les].steps[st.step];
      const go = e.target.closest('[data-go]'); if (go && b.querySelector('.learn')) { modal.hidden = true; if (st.onGo) st.onGo(go.dataset.go); e.stopPropagation(); return; }
      const les = e.target.closest('[data-les]'); if (les) { st.les = +les.dataset.les; st.step = 0; loadFrames(); store.set('pos', [st.les, st.step]); render(b); return; }
      const sp = e.target.closest('[data-step]'); if (sp) { st.step = +sp.dataset.step; loadFrames(); store.set('pos', [st.les, st.step]); render(b); return; }
      const pick = e.target.closest('[data-slot],[data-v]');
      if (pick && st.frames && st.predict && !st.answered) {
        const f = st.frames[st.fr]; if (!f.ask) return;
        const v = +(pick.dataset.slot !== undefined ? pick.dataset.slot : pick.dataset.v);
        const fb = b.querySelector('#lfb');
        if (v === f.ask.answer) { st.answered = true; render(b); const fb2 = b.querySelector('#lfb'); if (fb2) { fb2.textContent = '✓ right'; fb2.className = 'lfb ok'; } }
        else if (fb) { fb.textContent = '✗ not that one — think again'; fb.className = 'lfb no'; }
        return;
      }
      const c = e.target.closest('[data-l]'); if (!c) return;
      const a = c.dataset.l;
      if (a === 'pred') { st.predict = c.checked; store.set('predict', st.predict); render(b); return; }
      if (st.frames && ['first', 'prev', 'next', 'last'].includes(a)) {
        const n = st.frames.length;
        if (a === 'first') st.fr = 0; if (a === 'prev') st.fr = Math.max(0, st.fr - 1);
        if (a === 'next') st.fr = Math.min(n - 1, st.fr + 1);
        if (a === 'last') { if (st.predict) { while (st.fr < n - 1 && !st.frames[st.fr].ask) st.fr++; } else st.fr = n - 1; }
        st.answered = false; render(b); return;
      }
      if (a === 'check') {
        const v = (b.querySelector('#lc-in').value || '').trim().toLowerCase().replace(/\s+/g, ' ');
        const ok = stp.check.a.concat(stp.check.a2 || []).some(x => x.toLowerCase() === v || x.toLowerCase().replace(/\s+/g, '') === v.replace(/\s+/g, ''));
        const msg = b.querySelector('#lc-msg');
        if (ok) { msg.innerHTML = `<span class="lfb ok">✓ right.</span> ${esc(stp.check.why)}`; const d = store.get('done', {}); d[L[st.les].id + st.step] = 1; store.set('done', d); b.querySelectorAll('.lstep')[st.step].classList.add('ok'); }
        else msg.innerHTML = v ? `<span class="lfb no">✗ not yet.</span> <button type="button" class="sbtn" data-l="why">Show why</button>` : '';
        return;
      }
      if (a === 'why') { b.querySelector('#lc-msg').innerHTML = `<span class="muted">Answer: ${esc(stp.check.a[0])}.</span> ${esc(stp.check.why)}`; return; }
      if (a === 'snext' || a === 'sprev') {
        if (a === 'snext') { if (st.step < L[st.les].steps.length - 1) st.step++; else if (st.les < L.length - 1) { st.les++; st.step = 0; } }
        else { if (st.step > 0) st.step--; else if (st.les > 0) { st.les--; st.step = L[st.les].steps.length - 1; } }
        loadFrames(); store.set('pos', [st.les, st.step]); render(b); b.scrollTop = 0; b.closest('.modal-b') && (b.closest('.modal-b').scrollTop = 0);
      }
    });
  }
  return { open, lessons: L };
})();

