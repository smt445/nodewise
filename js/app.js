// ============================================================
//  The IDE: question list, editor, grading, visualizer
// ============================================================
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('nodewise:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('nodewise:' + k, JSON.stringify(v)); } catch (e) { } },
    del(k) { try { localStorage.removeItem('nodewise:' + k); } catch (e) { } },
  };
  for (const q of BANK) q.tests.forEach((t, i) => { t.expected = (EXPECTED[q.id] || [])[i] || ''; });
  const byId = new Map(BANK.map(q => [q.id, q]));
  const TYPE_ORDER = ['drill', 'impl', 'algo', 'adt', 'app', 'bugfix'];
  const TYPE_NAME = { drill: 'Pointer micro-drill', impl: 'Implementation', algo: 'Algorithm on a given class', adt: 'Restricted ADT client', app: 'Application', bugfix: 'Find the bug' };
  const famOf = id => FAMILIES.find(f => f.id === id);
  const famQs = fid => BANK.filter(q => q.fam === fid);
  // navigation order: by type, then family, then question
  const ORDER = [];
  // trees and hashing: the project-style sets (type 'app') come first
  const typeOrderFor = lab => lab >= 2 ? ['app', 'algo', 'drill', 'impl', 'adt', 'bugfix'] : TYPE_ORDER;
  for (const lab of [1, 2, 3]) for (const t of typeOrderFor(lab)) for (const f of FAMILIES.filter(f => f.type === t)) for (const q of famQs(f.id)) if ((q.lab || 1) === lab) ORDER.push(q.id);
  for (const q of BANK) if (!ORDER.includes(q.id)) ORDER.push(q.id);
  const labOf = id => (byId.get(id) && byId.get(id).lab) || 1;
  const LABS = [...new Set(BANK.map(q => q.lab || 1))].sort();
  const LAB_NAME = { 1: 'Lists & ADTs', 2: 'Trees', 3: 'Hashing & Graphs' };
  const curLab = () => { const l = store.get('lab', LABS[0]); return LABS.includes(l) ? l : LABS[LABS.length - 1]; };
  const BUGS_ALL = ORDER.filter(id => byId.get(id).type === 'bugfix'), BUG_SET = new Set(BUGS_ALL);
  const BUGS = () => BUGS_ALL.filter(id => labOf(id) === curLab());
  const bugOn = () => !!store.get('bugmode', false);
  const MAIN = () => ORDER.filter(id => !BUG_SET.has(id) && labOf(id) === curLab());
  const navList = () => bugOn() ? BUGS() : MAIN();

  let Q = null, activeFile = null, lastEval = null, vizOn = false, viz = null, applying = false, pred = null;
  const cache = new Map(); // qid -> last evaluation (this session)
  const refCache = new Map(); // qid -> evaluation of the reference solution (drill pictures, predict)

  // ---------------- progress: one record per question {code, st, hint, star, note, mist, at} ----------------
  const PR = (() => {
    const mem = new Map();
    function get(qid) {
      if (mem.has(qid)) return mem.get(qid);
      let r = store.get('q:' + qid, null);
      if (!r) { // migrate the older per-key format
        r = { code: {}, at: 0 };
        const q = byId.get(qid);
        if (q) for (const f of q.files) if (!f.locked) { const c = store.get(`code:${qid}:${f.name}`, null); if (c !== null) r.code[f.name] = c; }
        const st = store.get('st:' + qid, null); if (st) r.st = st;
        const h = store.get('hint:' + qid, 0); if (h) r.hint = h;
        if (Object.keys(r.code).length || r.st || r.hint) { r.at = 1; store.set('q:' + qid, r); }
      }
      if (!r.code) r.code = {};
      mem.set(qid, r); return r;
    }
    function update(qid, patch) { const r = Object.assign({}, get(qid), patch, { at: Date.now() }); mem.set(qid, r); store.set('q:' + qid, r); return r; }
    return { get, update };
  })();


  // ---------------- editor ----------------
  const ED = (() => {
    const host = $('#ace');
    if (window.ace) {
      try {
        ace.config.set('basePath', 'vendor/ace/');
        const editor = ace.edit(host, { theme: 'ace/theme/chrome', mode: 'ace/mode/c_cpp', fontSize: 14, fontFamily: '"IBM Plex Mono", Menlo, Monaco, Consolas, monospace', tabSize: 4, useSoftTabs: true, showPrintMargin: true, printMarginColumn: 80, enableBasicAutocompletion: false, enableLiveAutocompletion: false });
        const Range = ace.require('ace/range').Range;
        let sessions = {}, marker = null, gutterRow = null;
        editor.selection.on('changeCursor', () => { const p = editor.getCursorPosition(); $('#st-pos').textContent = `Ln ${p.row + 1}, Col ${p.column + 1}`; });
        editor.commands.addCommand({ name: 'save', bindKey: { win: 'Ctrl-S', mac: 'Cmd-S' }, exec: () => saveAll(true) });
        editor.commands.addCommand({ name: 'evaluate', bindKey: { win: 'Ctrl-Enter', mac: 'Cmd-Enter' }, exec: () => runEvaluate() });
        return {
          kind: 'ace',
          load(files) { sessions = {}; for (const f of files) { const s = ace.createEditSession(f.text, 'ace/mode/c_cpp'); s.setTabSize(4); s.setUseSoftTabs(true); s.on('change', () => markDirty(f.name)); sessions[f.name] = s; } },
          open(name, ro) { this.clearMark(); editor.setSession(sessions[name]); editor.setReadOnly(!!ro); editor.focus(); },
          get(name) { return sessions[name] ? sessions[name].getValue() : null; },
          set(name, v) { if (sessions[name]) sessions[name].setValue(v); },
          mark(line, cls) {
            this.clearMark(); if (!line) return;
            const s = editor.getSession(); marker = { s, id: s.addMarker(new Range(line - 1, 0, line - 1, 1), cls, 'fullLine') };
            if (cls === 'ace-errl') { s.addGutterDecoration(line - 1, 'ace-gerr'); gutterRow = { s, row: line - 1 }; }
            editor.scrollToLine(line - 1, true, false, () => { });
          },
          clearMark() { if (marker) { marker.s.removeMarker(marker.id); marker = null; } if (gutterRow) { gutterRow.s.removeGutterDecoration(gutterRow.row, 'ace-gerr'); gutterRow = null; } },
          goto(line) { editor.gotoLine(line, 0, true); editor.focus(); },
          row() { return editor.getCursorPosition().row + 1; },
          resize() { editor.resize(); },
        };
      } catch (e) { console.error(e); }
    }
    // fallback: plain textarea
    host.remove();
    const ta = document.createElement('textarea'); ta.className = 'fallback'; ta.id = 'code'; ta.spellcheck = false; $('#edwrap').appendChild(ta);
    let texts = {}, cur = null;
    ta.addEventListener('input', () => { texts[cur] = ta.value; markDirty(cur); });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = s + 4; texts[cur] = ta.value; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runEvaluate(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); saveAll(true); }
    });
    return {
      kind: 'textarea',
      load(files) { texts = {}; for (const f of files) texts[f.name] = f.text; },
      open(name, ro) { cur = name; ta.value = texts[name]; ta.readOnly = !!ro; },
      get(name) { return texts[name] !== undefined ? texts[name] : null; },
      set(name, v) { texts[name] = v; if (cur === name) ta.value = v; },
      mark() { }, clearMark() { },
      row() { return ta.value.slice(0, ta.selectionStart).split('\n').length; },
      goto(line) { const lines = ta.value.split('\n'); let p = 0; for (let i = 0; i < line - 1 && i < lines.length; i++) p += lines[i].length + 1; ta.focus(); ta.setSelectionRange(p, p); },
      resize() { },
    };
  })();

  // ---------------- question loading ----------------
  const statusOf = id => PR.get(id).st || null;
  const MYF = 'my_test.cpp';
  let myRun = null, showMy = false;
  function defaultMyTest(q) {
    if (q.myTest) return q.myTest;
    const help = q.support === 'node' ? 'makeList(arr, n) builds a list, printList(p) prints it, freeList(p) deletes it'
      : q.support === 'adt' ? 'printStack(S) and printQueue(Q) print a Stack / Queue (bottom→top, front→back)'
      : q.files.some(f => f.name === 'IntList.h') ? 'list.pushBack(x) appends, list.print() prints'
      : q.files.some(f => f.name === 'DList.h') ? 'd.build(arr, n) appends, d.print() prints both directions'
      : 'use the class exactly like the tests do';
    return '// My test: your own main(). Change anything, then press "Run my test" (▶).\n// It runs against your current files; Visualize works on it too.\n// Helpers: ' + help + '.\n// Below: a copy of test 1 to start from.\nint main() {\n' + q.tests[0].code + '\n    return 0;\n}\n';
  }
  const allFiles = () => Q.files.concat([{ name: MYF, mine: true, starter: defaultMyTest(Q) }]);
  const fobj = name => allFiles().find(x => x.name === name);
  function editable(q) { return q.files.filter(f => !f.locked); }
  function fileText(q, f) { if (f.locked) return f.src; const s = PR.get(q.id).code[f.name]; return s !== undefined && s !== null ? s : f.starter; }
  const dirty = new Set();
  function markDirty(name) { if (!Q || applying) return; const f = fobj(name); if (!f || f.locked) return; dirty.add(name); renderTabs(); clearTimeout(markDirty.t); markDirty.t = setTimeout(() => saveAll(false), 800); }
  function saveAll(explicit) {
    if (!Q) return;
    const rec = PR.get(Q.id), code = Object.assign({}, rec.code); let changed = false;
    for (const f of editable(Q)) {
      const v = ED.get(f.name); if (v === null) continue;
      if (code[f.name] === undefined && v === f.starter) continue;
      if (code[f.name] !== v) { code[f.name] = v; changed = true; }
    }
    const patch = changed ? { code } : {};
    const mt = ED.get(MYF);
    if (mt !== null && mt !== (rec.mytest !== undefined ? rec.mytest : defaultMyTest(Q))) patch.mytest = mt;
    if (Object.keys(patch).length) PR.update(Q.id, patch);
    dirty.clear(); renderTabs();
    if (explicit) flash('Saved');
  }
  let flashT = null, flashSaved = null;
  function flash(msg, ms) { const c = $('#gradechip'); if (!flashSaved) flashSaved = { hidden: c.hidden, txt: c.textContent, cls: c.className }; clearTimeout(flashT); c.hidden = false; c.className = 'gradechip'; c.textContent = msg; flashT = setTimeout(() => { c.textContent = flashSaved.txt; c.className = flashSaved.cls; c.hidden = flashSaved.hidden; flashSaved = null; }, ms || 900); }

  function selectQuestion(id, keepHash) {
    if (Q) saveAll(false);
    Q = byId.get(id) || byId.get(ORDER[0]);
    store.set('last', Q.id);
    if (!keepHash) { try { history.replaceState(null, '', '#' + Q.id); } catch (e) { } }
    const mt = PR.get(Q.id).mytest;
    const files = allFiles().map(f => ({ name: f.name, text: f.mine ? (mt !== undefined ? mt : f.starter) : fileText(Q, f) }));
    myRun = null; showMy = false;
    ED.load(files);
    dirty.clear();
    activeFile = editable(Q)[0].name;
    lastEval = cache.get(Q.id) || null;
    closeViz();
    renderHeader(); renderFiles(); renderTabs(); openFile(activeFile); renderDesc(); renderComments(); renderIndex(); renderProgress();
    const txt = ED.get(activeFile) || '';
    const lines = txt.split('\n');
    let ln = lines.findIndex(l => l.includes('TODO Part A'));
    if (ln < 0) ln = lines.findIndex(l => l.includes('TODO'));
    if (ln >= 0) { const m = lines.findIndex(l => l.includes('======================= TODO')); if (m >= 0 && !lines[ln].includes('TODO Part A')) ln = m; ED.goto(ln + 1); }
    document.body.classList.remove('drawer-open');
    $('#tb-bugline').hidden = Q.type !== 'bugfix';
    if (!BUG_SET.has(Q.id)) store.set('lastMain' + labOf(Q.id), Q.id); else store.set('lastBug' + labOf(Q.id), Q.id);
    if (labOf(Q.id) !== curLab()) { store.set('lab', labOf(Q.id)); renderLabTabs(); renderIndex(); renderProgress(); }
    { const L = navList(), k = L.indexOf(Q.id); $('#navpos').textContent = k >= 0 ? `${k + 1} / ${L.length}` : '–'; $('#navpos').title = k >= 0 ? (bugOn() ? 'Position in Find the bug' : 'Position in the question list') : 'This question is not in the current list'; }
  }
  function openFile(name) {
    activeFile = name;
    const f = fobj(name);
    ED.open(name, f.locked);
    $('#st-file').textContent = name + (f.locked ? '  (read-only)' : f.mine ? '  (your own test — not graded)' : '');
    renderFiles(); renderTabs();
  }
  const ICON_LOCK = '<svg viewBox="0 0 16 16" aria-label="read-only"><rect x="3" y="7" width="10" height="7" rx="1" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  const ICON_RUN = '<svg viewBox="0 0 16 16" aria-label="my test"><path d="M4 2.5v11l9-5.5z" fill="#2a6b26"/></svg>';
  const ICON_EDIT = '<svg viewBox="0 0 16 16" aria-label="editable"><path d="M8 1.5l5.5 2v4.2c0 3.3-2.4 5.8-5.5 6.8-3.1-1-5.5-3.5-5.5-6.8V3.5z" fill="currentColor"/></svg>';
  function renderFiles() {
    $('#filelist').innerHTML = allFiles().map(f => `<button class="fitem${f.name === activeFile ? ' on' : ''}${f.mine ? ' mine' : ''}" type="button" data-f="${esc(f.name)}"><span class="fn">${esc(f.name)}</span>${f.locked ? ICON_LOCK : f.mine ? ICON_RUN : ICON_EDIT}</button>`).join('');
  }
  function renderTabs() {
    if (!Q) return;
    $('#ftabs').innerHTML = allFiles().map(f => `<button class="ftab${f.name === activeFile ? ' on' : ''}${f.mine ? ' mine' : ''}" type="button" data-f="${esc(f.name)}">${esc(f.name)} ${f.locked ? ICON_LOCK : (dirty.has(f.name) ? '<span class="dirty" title="unsaved"></span>' : f.mine ? ICON_RUN : ICON_EDIT)}</button>`).join('');
  }
  function renderHeader() {
    const fam = famOf(Q.fam);
    $('#q-title').textContent = Q.title;
    const starOn = !!PR.get(Q.id).star; const sb = $('#q-star'); sb.textContent = starOn ? '★' : '☆'; sb.setAttribute('aria-pressed', String(starOn)); sb.title = starOn ? 'Starred — click to unstar' : 'Star this question to revisit it';
    const st = statusOf(Q.id);
    $('#q-dates').textContent = `${Q.tests.length} tests` + (st ? ` · best ${st.best}` : '');
    $('#q-dates').title = `${TYPE_NAME[Q.type]} · ${fam ? fam.title : ''}`;
    $('#crumbs').innerHTML = `${esc(LAB_NAME[labOf(Q.id)] || '')} / ${esc(fam ? fam.title : '')} / <b>${esc(Q.title)}</b>`;
    document.documentElement.style.setProperty('--act-h', '0px');
    const chip = $('#gradechip');
    if (lastEval && !lastEval.compile) { chip.hidden = false; chip.textContent = `Grade ${lastEval.grade} / 100`; chip.className = 'gradechip ' + (lastEval.grade === 100 ? 'ok' : 'bad'); }
    else if (lastEval && lastEval.compile) { chip.hidden = false; chip.textContent = 'Compilation failed'; chip.className = 'gradechip bad'; }
    else chip.hidden = true;
  }
  function renderProgress() {
    const set = BANK.filter(q => q.type !== 'bugfix' && (q.lab || 1) === curLab());   // bug questions have their own counter
    const done = set.filter(q => (statusOf(q.id) || {}).best === 100).length;
    $('#ptext').textContent = `${done} / ${set.length}`;
    $('#pbar').style.width = (100 * done / set.length) + '%';
  }

  // ---------------- description / hints / siblings ----------------
  function constraintList(q) {
    const c = q.checks || {}; const out = [];
    if (c.mustRecurse) out.push('must be recursive');
    if (c.noRecursion) out.push('must NOT be recursive');
    if (c.noNew) out.push('no new nodes (no new)');
    if (c.relink) out.push('change links, not data');
    if (c.maxStacks !== undefined) out.push(c.maxStacks ? `at most ${c.maxStacks} extra Stack` : 'no extra Stack');
    if (c.maxQueues !== undefined) out.push(c.maxQueues ? `at most ${c.maxQueues} extra Queue` : 'no extra Queue');
    if (c.maxDecls !== undefined) out.push(c.maxDecls ? `at most ${c.maxDecls} local variable(s), given ones included` : 'no local variables');
    if (q.type === 'adt') out.push('use only the given interface; restore the structures');
    if (q.parts) out.push('graded in parts: ' + q.parts.map(p => p.t.split(' — ')[0] + ' ' + p.w).join(' · ') + ' — a part counts only its own tests');
    if ((q.lab || 1) === 3) out.push('allowed: vector, list, queue, stack, priority_queue, pair, std::sort');
    out.push('memory is checked (valgrind-style)');
    return out;
  }
  function siblingInfo(q) {
    const qs = famQs(q.fam); const base = qs[0];
    const basePassed = (statusOf(base.id) || {}).best === 100;
    return { qs, base, locked: (x) => x !== base && !basePassed && x.type !== 'bugfix' && (x.lab || 1) !== 3 };
  }
  function ago(t) { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; }
  const canPredict = q => (q.type === 'algo' || q.type === 'drill') && !!q.target && !q.drillCond;
  // "What you can call": the public functions (and struct fields) of every given header, read from the files themselves
  function apiOf(src) {
    const out = [];
    const s = src.replace(/\/\*[\s\S]*?\*\//g, '');
    const re = /(?:template\s*<[^>]*>\s*)?(class|struct)\s+(\w+)[^;{]*\{/g; let m;
    while ((m = re.exec(s))) {
      let d = 1, k = re.lastIndex; while (k < s.length && d > 0) { if (s[k] === '{') d++; else if (s[k] === '}') d--; k++; }
      const body = s.slice(re.lastIndex, k - 1), name = m[2];
      let vis = m[1] === 'struct' ? 'public' : 'private', depth = 0; const lines = [];
      for (let raw of body.split('\n')) {
        const line = raw.replace(/\/\/.*$/, '').trim();
        const v = line.match(/^(public|private|protected)\s*:/); if (v && depth === 0) { vis = v[1]; continue; }
        if (depth === 0 && vis === 'public' && line && !/^[{}]/.test(line) && !/^(friend|typedef|using)\b/.test(line)) {
          let t = line.replace(/\s*\{.*$/, ';').replace(/\s+/g, ' ');
          if (/;$/.test(t) && !/^~/.test(t) && !(new RegExp('^' + name + '\\s*\\(')).test(t) && !/operator=/.test(t)) lines.push(t);
        }
        for (const ch of line) { if (ch === '{') depth++; else if (ch === '}') depth--; }
      }
      if (lines.length) out.push({ name, kind: m[1], lines });
      re.lastIndex = k;
    }
    return out;
  }
  function apiBoxHTML(q) {
    const groups = [];
    for (const f of q.files) {
      if (!/\.h$/.test(f.name) || /_test\.h$/.test(f.name)) continue;
      const src = f.locked ? f.src : f.starter; if (!src) continue;
      for (const g of apiOf(src)) if (!/Exception$/.test(g.name) && !groups.some(x => x.name === g.name)) groups.push(g);
    }
    if (!groups.length) return '';
    return `<details class="api"><summary>📚 What you can call — public functions of the given classes (${groups.map(g => esc(g.name)).join(' · ')})</summary><div class="apic">${groups.map(g => `<h5>${esc(g.kind)} ${esc(g.name)}</h5><pre>${esc(g.lines.join('\n'))}</pre>`).join('')}<div class="apin">A class can use its OWN private members, and only these public functions of the other classes.</div></div></details>`;
  }
  function renderDesc() {
    const q = Q; const fam = famOf(q.fam);
    const rec = PR.get(q.id);
    const lvl = rec.hint || 0;
    const si = siblingInfo(q);
    let h = `<h2>${esc(q.title)}</h2><div class="badges"><span class="badge t-${q.type}">${esc(TYPE_NAME[q.type])}</span>${rec.star ? '<span class="badge" style="background:#fff8e1;color:#8a6400">★ starred</span>' : ''}</div>`;
    if (q.bug) h += `<div class="bughunt">${rec.bugFound ? '✅ Bug located' : '🔎 Not located yet'}${rec.bugTries ? ` · ${rec.bugTries} guess${rec.bugTries > 1 ? 'es' : ''}` : ''} — <button class="lnk" type="button" data-act="bugline">🎯 Is it the line under my cursor?</button></div>`;
    h += `<div class="txt">${q.desc}</div>`;
    if (!q.workspace && (q.lab || 1) >= 2) h += apiBoxHTML(q);
    if (q.drill) h += `<div class="drillpics" id="drillpics"><h3>The picture</h3><div class="muted">Drawing…</div></div>`;
    h += `<ul class="cons">${constraintList(q).map(c => `<li>${esc(c)}</li>`).join('')}</ul>`;
    if (fam && (q.lab || 1) !== 3) h += `<div class="fam"><b>${esc(fam.title)}:</b> ${esc(fam.blurb)}</div>`;
    if (canPredict(q) && !q.drill && !examMode()) h += `<div class="predict-cta"><button class="sbtn" type="button" data-act="predict">🎯 Predict the final picture</button> <span class="muted">draw the arrows the correct code ends with, before you code</span></div>`;
    if (q.workspace) { /* no hints / solution in a workspace */ }
    else if (q.noHelp) h += `<div class="hints"><h3>Hints</h3><div class="muted">🔒 This question is graded by tests only: no hints, no solution.</div></div>`;
    else if (examMode()) h += `<div class="hints"><h3>Hints</h3><div class="muted">🔒 Hints and the solution are off in exam mode.</div></div>`;
    else {
    h += `<div class="hints"><h3>Hints</h3>`;
    const names = q.bug ? ['Kind of bug', 'Where', 'The fix'] : (q.lab || 1) === 3 ? ['Idea', 'Skeleton', 'Almost the code'] : ['Pattern', 'Steps', 'Skeleton'];
    for (let i = 0; i < Math.min(lvl, q.hints.length); i++) {
      const t = q.hints[i];
      h += `<div class="hint"><div class="hl">Hint ${i + 1} — ${names[i]}</div>${i === 2 ? `<pre>${esc(t)}</pre>` : esc(t)}</div>`;
    }
    if (lvl < q.hints.length) h += `<button class="sbtn" type="button" data-act="hint">Show hint ${lvl + 1} (${names[lvl]})</button>`;
    h += `<button class="sbtn" type="button" data-act="solution">Show solution</button></div>`;
    }
    h += `<div class="notes"><h3>My notes</h3><textarea id="note" placeholder="e.g. save next BEFORE delete; front is the special case" aria-label="My notes for this question">${esc(rec.note || '')}</textarea><div class="saved" id="note-st"></div></div>`;
    const ms = (rec.mist || []).slice(-6).reverse();
    if (ms.length) {
      h += `<div class="attempts"><h3>Your attempts</h3><ol>`;
      for (const m of ms) h += `<li><span class="g ${m.g === 100 ? 'ok' : 'bad'}">${m.g}</span>${m.k.map(k => `<span class="kind">${esc(k)}</span>`).join(' ')}<span class="when">${ago(m.t)}</span></li>`;
      h += `</ol></div>`;
    }
    if (si.qs.length > 1 && (q.lab || 1) !== 3) {
      h += `<div class="sibs"><h3>This family</h3><ul>`;
      for (const x of si.qs) {
        const st = statusOf(x.id); const mark = st && st.best === 100 ? '✓' : st ? '•' : '○';
        const lock = si.locked(x) ? ` <span class="muted">(unlocks after “${esc(si.base.title)}”)</span>` : '';
        h += `<li>${mark} ${x === si.base ? '' : '↳ '}${x.id === q.id ? `<b>${esc(x.title)}</b>` : `<button class="lnk" type="button" data-go="${x.id}">${esc(x.title)}</button>`}${lock}${PR.get(x.id).star ? ' <span style="color:#d39b00">★</span>' : ''}</li>`;
      }
      h += `</ul></div>`;
    }
    $('#desc').innerHTML = h;
    if (q.drill) setTimeout(() => drawDrillPics(q), 0);
  }

  // reference solution run (drill pictures + predict); cached per question
  function refRun(q) {
    if (refCache.has(q.id)) return refCache.get(q.id);
    const code = {}; for (const f of editable(q)) code[f.name] = f.solution;
    let r = null; try { r = evaluate(q, code); } catch (e) { console.error(e); }
    refCache.set(q.id, r); return r;
  }
  // [before, after] step indices around the "your lines" gap (first execution)
  function gapSteps(q, tr) {
    const f = editable(q)[0]; const L = f.solution.split('\n');
    if (q.drillCond) { // before the loop / after the loop (the last time the condition is checked)
      const wl = L.findIndex(l => l.includes('◀ stop condition')) + 1;
      const idx = []; tr.forEach((s, i) => { if (s.file === f.name && s.line === wl) idx.push(i); });
      if (!idx.length) return null;
      return [Math.max(0, idx[0] - 1), idx[idx.length - 1]];
    }
    const a = L.findIndex(l => l.includes('▼▼▼')) + 1, b = L.findIndex(l => l.includes('▲▲▲')) + 1;
    const inGap = s => s.file === f.name && s.line > a && s.line < b;
    const i0 = tr.findIndex(inGap); if (i0 < 0) return null;
    let i1 = i0; while (i1 + 1 < tr.length && inGap(tr[i1 + 1])) i1++;
    return [Math.max(0, i0 - 1), i1];
  }
  function drawDrillPics(q) {
    if (Q !== q) return;
    const box = $('#drillpics'); if (!box) return;
    const r = refRun(q);
    const ti = r && r.results ? r.results.findIndex(t => t.trace && t.trace.length) : -1;
    if (ti < 0) { box.innerHTML = '<h3>The picture</h3><div class="muted">No picture for this drill.</div>'; return; }
    const t = r.results[ti], tr = t.trace, meta = t.meta || {};
    const g = gapSteps(q, tr); if (!g) { box.innerHTML = ''; return; }
    const ctx = { meta, lay: VIZ.layout(tr, meta), P: q, padl: VIZ.padFor(tr, meta) };
    const pic = (k, title) => `<div class="pic"><div class="ph">${title}</div>${VIZ.render(tr, k, ctx).svg}</div>`;
    box.innerHTML = `<h3>The picture <span class="muted" style="font-weight:400">(test 1: ${esc(t.name)})</span></h3>` + (q.drillCond ? pic(g[0], 'Before the loop') + pic(g[1], 'After the loop — this is where the walker must stop') : pic(g[0], 'Before your lines') + pic(g[1], 'After your lines (orange = changed by the last line)'));
  }
  function showHint() {
    if (examMode()) { flash('Exam mode: hints are off'); return; }
    if (Q.noHelp || Q.workspace) { flash('No hints for this question — tests only'); return; }
    const lvl = PR.get(Q.id).hint || 0;
    if (lvl < Q.hints.length) PR.update(Q.id, { hint: lvl + 1 });
    $('#sec-desc').open = true; renderDesc();
    const hs = document.querySelectorAll('.hint'); if (hs.length) hs[hs.length - 1].scrollIntoView({ block: 'nearest' });
  }
  function showSolution() {
    if (examMode()) { flash('Exam mode: solution is off'); return; }
    if (Q.noHelp || Q.workspace) return;
    const files = editable(Q);
    $('#modal-t').textContent = 'Reference solution — ' + Q.title;
    $('#modal-b').innerHTML = files.map(f => `<h4>${esc(f.name)}</h4><pre>${esc(f.solution)}</pre><p><button class="sbtn" type="button" data-load="${esc(f.name)}">Load into my ${esc(f.name)}</button> <span class="muted">overwrites your version of this file</span></p>`).join('');
    $('#modal').hidden = false;
    $('#modal-x').focus();
  }

  // ---------------- exam mode / guide ----------------
  const examMode = () => !!store.get('exam', false);
  // exam clock: counts up from the moment Exam mode is switched on (kept across reloads)
  function examClock() {
    const el = $('#examclock'); if (!el) return;
    const t0 = store.get('examStart', 0);
    if (!examMode() || !t0) { el.hidden = true; return; }
    const s = Math.floor((Date.now() - t0) / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    el.hidden = false;
    el.textContent = `⏱ ${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    el.classList.toggle('late', s >= 7200);
    el.title = s >= 7200 ? 'Over 2 hours' : 'Time since Exam mode was switched on (turns red after 2 hours)';
  }
  function setExam(on) {
    if (on && !examMode()) store.set('examStart', Date.now());
    if (!on) store.set('examStart', 0);
    store.set('exam', !!on);
    const b = $('#tb-exam'); b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', String(!!on));
    $('#tb-viz').disabled = !!on; $('#tb-hint').disabled = !!on;
    if (on) closeViz();
    renderComments(); renderDesc();
    flash(on ? 'Exam mode on' : 'Exam mode off');
    examClock();
  }
  function renderLabTabs() {
    $('#labtabs').innerHTML = LABS.map(l => `<button class="labtab${l === curLab() ? ' on' : ''}" type="button" data-lab="${l}">${esc(LAB_NAME[l] || 'Set ' + l)}</button>`).join('');
  }
  function setLab(l) {
    if (l === curLab() && labOf(Q.id) === l) return;
    store.set('lab', l); renderLabTabs();
    const BG = BUGS();
    if (bugOn() && !BG.length) { store.set('bugmode', false); $('#btn-bugs').classList.remove('on'); }
    const L = navList();
    const keep = store.get(bugOn() ? 'lastBug' + l : 'lastMain' + l, null);
    selectQuestion(L.includes(keep) ? keep : L[0]);
    renderIndex(); renderProgress();
  }
  function setBugMode(on) {
    store.set('bugmode', !!on);
    $('#btn-bugs').classList.toggle('on', bugOn());
    renderIndex(); renderProgress();
    if (bugOn()) { const BG = BUGS(); if (!BG.length) { store.set('bugmode', false); $('#btn-bugs').classList.remove('on'); renderIndex(); renderProgress(); flash('No Find-the-bug questions in this set yet'); return; } const nxt = BG.find(id => (statusOf(id) || {}).best !== 100) || BG[0]; if (!BG.includes(Q.id)) selectQuestion(nxt); flash('Find the bug: ' + BG.length + ' broken programs — one bug each'); }
    else { flash('Back to the questions'); if (BUG_SET.has(Q.id)) selectQuestion(store.get('lastMain' + curLab(), MAIN()[0])); }
  }
  // the bug's lines, as text, in the broken starter (so the check still works after you edit other lines)
  function bugTargets(q) {
    const f = q.files.find(x => x.name === q.bug.file); const L = f.starter.split('\n');
    return q.bug.acc.map(n => ({ n, t: (L[n - 1] || '').trim() }));
  }
  function checkBugLine() {
    if (!Q.bug) return;
    if (activeFile !== Q.bug.file) { flash(`Open ${Q.bug.file} and put the cursor on the line you suspect`); return; }
    const row = ED.row(), cur = ((ED.get(activeFile) || '').split('\n')[row - 1] || '').trim();
    const T = bugTargets(Q);
    const hit = T.some(x => x.n === row || (x.t.length > 3 && x.t === cur));
    const rec = PR.get(Q.id); const tries = (rec.bugTries || 0) + 1;
    PR.update(Q.id, { bugTries: tries, bugFound: rec.bugFound || hit });
    if (hit) flash(Q.bug.missing ? `✅ Yes — something is MISSING right here (try ${tries}). Now add it and Evaluate.` : Q.bug.acc.length === 2 ? `✅ Yes — these two lines are the problem (try ${tries}). Now fix them and Evaluate.` : `✅ Yes — line ${row} is the bug (try ${tries}). Now fix it and Evaluate.`, 4000);
    else flash(`❌ Not line ${row}. Trace the smallest test by hand.${tries >= 3 && !examMode() ? ' (Hint 2 tells the line.)' : ''}`, 3500);
    renderDesc();
  }
  function showLearn(which) { if (typeof LEARN === 'undefined') return; LEARN.open($('#modal'), which, id => { if (byId.has(id)) { if (labOf(id) !== curLab()) { store.set('lab', labOf(id)); renderLabTabs(); } selectQuestion(id); renderIndex(); renderProgress(); } }); }
  // ---------- your code vs the reference, line by line (after 100) ----------
  function lineDiff(A, B) {   // LCS on lines → [{t:'=', a, b} | {t:'-', a} | {t:'+', b}]
    const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i].trim() === B[j].trim() ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (A[i].trim() === B[j].trim()) { out.push({ t: '=', a: A[i], b: B[j] }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: '-', a: A[i++] }); else out.push({ t: '+', b: B[j++] }); }
    while (i < n) out.push({ t: '-', a: A[i++] }); while (j < m) out.push({ t: '+', b: B[j++] });
    return out;
  }
  function showCompare() {
    let h = '<div class="cmpwrap"><p class="muted">Left: your code. Right: the reference. Only the parts that differ are shown, with 2 lines of context. Different is not wrong — your tests pass; look for shorter or clearer ways.</p>';
    for (const f of editable(Q)) {
      if (!f.solution) continue;
      const mine = String(fileText(Q, f)).split('\n'), ref = String(f.solution).split('\n');
      const d = lineDiff(mine, ref);
      if (!d.some(x => x.t !== '=')) { h += `<h4>${esc(f.name)} — identical to the reference</h4>`; continue; }
      const keep = d.map((x, k) => x.t !== '=' || d.slice(Math.max(0, k - 2), k + 3).some(y => y.t !== '='));
      h += `<h4>${esc(f.name)}</h4><table class="cmp"><tbody>`;
      let gap = false;
      d.forEach((x, k) => {
        if (!keep[k]) { if (!gap) h += '<tr class="cgap"><td colspan="2">⋯</td></tr>'; gap = true; return; }
        gap = false;
        h += x.t === '=' ? `<tr><td>${esc(x.a)}</td><td>${esc(x.b)}</td></tr>` : x.t === '-' ? `<tr><td class="cdel">${esc(x.a)}</td><td></td></tr>` : `<tr><td></td><td class="cadd">${esc(x.b)}</td></tr>`;
      });
      h += '</tbody></table>';
    }
    h += '</div>';
    $('#modal-t').textContent = 'Your code vs the reference solution'; $('#modal-b').innerHTML = h; $('#modal').hidden = false; $('#modal').classList.add('wide');
  }
  function showTactics(focus) {
    $('#modal-t').textContent = '🧭 Tactics — how to start a question';
    $('#modal-b').innerHTML = tacticsHTML(curLab(), focus || '') + `<button class="sbtn primary" type="button" id="guide-ok">Close</button>`;
    $('#modal').hidden = false;
    if (focus) { const el = document.getElementById('tp-' + focus); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30); }
    else $('#modal-b').scrollTop = 0;
  }
  function showGuide() {
    const fam = id => { const f = famOf(id); const q = famQs(id)[0]; return f && q ? `<button class="lnk" type="button" data-mq="${q.id}">${esc(f.title)}</button>` : ''; };
    $('#modal-t').textContent = 'Guide';
    $('#modal-b').innerHTML = `<div class="guide">
      <p>Every question works like an auto-grader: edit the file, press <b>Evaluate</b> (Ctrl+Enter), read the Comments. Compile errors are checked like g++ does — if g++ would reject it, so does this site.</p>
      <ol class="gsteps">
        <li><b>📘 Learn</b> — short lessons for a new topic (hashing, graphs): a few steps each, pictures you step through with the matching C++ beside them (the running lines lit, the wrong line of a mistake in red), <b>Predict</b> mode (you choose the next slot / vertex before it is shown), a check question, then <b>Go to the question</b>.</li>
        <li><b>Evaluate</b> — runs every test and shows output, expected output and leaks. Hashing and graph questions have <b>Part A / B / C</b>, weighted 30 / 30 / 40. At 100 you can <b>compare your code with the reference</b> line by line.</li>
        <li><b>Screen</b> — hide the file list / right panel with the two buttons at the top right (or Alt+1 / Alt+2, or click the ◀ ▶ on the dividers); drag a divider to resize (remembered); <b>⛶</b> = full screen, Esc to leave.</li>
        <li><b>Visualize</b> — step through a test: nodes and pointers are drawn, the editor line is highlighted. The yellow <b>🩺</b> line at the top says what went wrong; <b>⚠</b> jumps to the step where it first happens.</li>
        <li><b>🌳 Calls</b> (in the visualizer, on by default for recursion) — the tree of calls: blue = running, orange = waiting for a child, green = returned with its value; the returned values also appear on the data nodes. <b>⤺ ⤻</b> jump call by call.</li>
        <li><b>my_test.cpp</b> + <b>▶ Run my test</b> — your own main() with any input; visualize it too.</li>
        <li><b>Find the bug</b> (in the ☰ menu) — broken programs with one bug each: put the cursor on the line, press <b>🎯 Is it this line?</b>, then fix it.</li>
        <li><b>Hashing and graph visualizer</b> — besides memory it draws the <b>hash table</b> (slots: ACTIVE / DELETED ✕ / EMPTY, the slot being probed in orange) and the <b>graph</b>, read from the running function's vectors of size n by their type, whatever their names: the first <code>vector&lt;bool&gt;</code> paints its vertices green, the first number vector is written above each vertex in blue, the second below it in brown; queue orange, current vertex filled.</li>
        <li><b>🎯 What this test checks</b> — under a failed hashing or graph test: the one rule of the task that this test catches.</li>
        <li><b>Hint</b> — three levels. <b>★</b>, notes, <b>Mistake log</b> — what you keep getting wrong. <b>Exam mode</b> hides every extra (hints, visualizer, solution), so you practise without help.</li>
        <li><b>◀ ▶</b> walk the list below; the number between them is your position.</li>
      </ol>
      <h4>Full order (${esc(LAB_NAME[curLab()] || '')})</h4>
      ${curLab() !== 1 ? `<ol class="gorder">${FAMILIES.filter(f => famQs(f.id).some(q => (q.lab || 1) === curLab() && q.type !== 'bugfix')).map(f => `<li>${fam(f.id)} <span class="muted">(${famQs(f.id).length})</span></li>`).join('')}</ol>` : ''}
      <ol class="gorder"${curLab() !== 1 ? ' hidden' : ''}>
        <li>${fam('drill-node')} → ${fam('drill-dll')} <span class="muted">(the 2–6 lines that move arrows)</span></li>
        <li>${fam('lab-walk')} → ${fam('lab-before')} → ${fam('lab-remove')}</li>
        <li>${fam('lab-reverse')} → ${fam('lab-relink')} → ${fam('lab-two')} → ${fam('lab-runner')}</li>
        <li>${fam('node-basics')} → ${fam('node-surgery')} → ${fam('dll-ops')} → ${fam('dll-ends')} → ${fam('hard-relink')}</li>
        <li>${fam('stk-scan')} → ${fam('stk-rec')} → ${fam('que-sentinel')} → ${fam('mix')} → ${fam('sq-more')} → ${fam('parse')}</li>
        <li>Implementation: ${fam('impl-ll')} → ${fam('impl-deque')} → ${fam('impl-circ')} → ${fam('impl-array')} → ${fam('impl-aqueue')} → ${fam('impl-linked')} → ${fam('impl-lqueue')} → ${fam('impl-comp')} → ${fam('list16')}</li>
        <li>Applications: ${fam('app-queue')} → ${fam('app-stack')}</li>
      </ol>
      <p class="muted">In each family solve the first question; the ↳ siblings twist the same pattern.</p>
      <button class="sbtn primary" type="button" id="guide-ok">Got it</button></div>`;
    $('#modal').hidden = false;
    store.set('guide-seen', true); store.set('guide-v', 4);
  }

  // ---------------- mistake log ----------------
  function classify(res) {
    if (res.compile) return { kinds: ['compile error'], msg: res.compile.msg || '' };
    const k = new Set(); let msg = '';
    for (const r of res.results) {
      if (r.status === 'pass') continue;
      if (r.status === 'timeout') { k.add('infinite loop / timeout'); if (!msg && r.crash) msg = r.crash.msg || ''; }
      else if (r.status === 'crash') {
        const m = (r.crash && r.crash.msg) || '';
        k.add(r.crash && r.crash.kind === 'exception' ? 'uncaught exception'
          : /NULL pointer|currently NULL/i.test(m) ? 'NULL dereference'
          : /use after delete|deleted/i.test(m) ? 'use after delete'
          : /uninitiali[sz]ed/i.test(m) ? 'uninitialized pointer/value'
          : /Out-of-bounds/i.test(m) ? 'out of bounds'
          : /Stack overflow/i.test(m) ? 'missing base case'
          : /double|twice/i.test(m) ? 'double delete'
          : 'crash');
        if (!msg) msg = m;
      } else if (!r.outOk) k.add('wrong output');
      if (r.leak) k.add('memory leak');
      for (const c of r.issues || []) k.add(/new nodes/i.test(c) ? 'used new (relink only)' : /data was overwritten/i.test(c) ? 'changed data, not links' : /recurs/i.test(c) ? 'recursion rule' : /Stack|Queue/.test(c) ? 'extra structure' : /variable/i.test(c) ? 'too many variables' : 'constraint');
    }
    return { kinds: [...k], msg };
  }
  function showMistakes() {
    const agg = new Map(); const recent = []; let tries = 0, failed = 0;
    for (const q of BANK) {
      const ms = PR.get(q.id).mist || [];
      for (const m of ms) {
        tries++; if (m.g < 100) failed++;
        for (const k of m.k) { const a = agg.get(k) || { n: 0, qs: new Set() }; a.n++; a.qs.add(q.id); agg.set(k, a); }
        if (m.g < 100) recent.push({ q, m });
      }
    }
    recent.sort((a, b) => b.m.t - a.m.t);
    const rows = [...agg.entries()].sort((a, b) => b[1].n - a[1].n);
    const max = rows.length ? rows[0][1].n : 1;
    const todo = BANK.filter(q => { const r = PR.get(q.id); return (r.mist || []).length && !(r.st && r.st.best === 100); });
    const starred = BANK.filter(q => PR.get(q.id).star);
    const link = q => `<button class="lnk" type="button" data-mq="${q.id}">${esc(q.title)}</button>`;
    let h = '';
    if (!tries) h = '<p>No attempts yet. Every Evaluate is logged here: what went wrong (NULL dereference, leak, wrong output, used <code>new</code>…), per question.</p>';
    else {
      h += `<p>${tries} evaluation(s), ${failed} not at 100. The same mistake kind showing up across many questions is a pattern to fix, not bad luck.</p>`;
      h += `<table class="mtable"><thead><tr><th>Mistake</th><th class="n">Times</th><th class="n">Questions</th><th style="width:30%"></th></tr></thead><tbody>`;
      for (const [k, a] of rows) h += `<tr><td><span class="kind">${esc(k)}</span></td><td class="n">${a.n}</td><td class="n">${a.qs.size}</td><td><div class="mbar" style="width:${Math.max(6, 100 * a.n / max)}%"></div></td></tr>`;
      h += `</tbody></table>`;
      if (todo.length) h += `<h4>Tried but not passed (${todo.length})</h4><p>${todo.map(link).join(' · ')}</p>`;
      if (recent.length) {
        h += `<h4>Recent failed attempts</h4><table class="mtable"><tbody>`;
        for (const { q, m } of recent.slice(0, 25)) h += `<tr><td>${link(q)}</td><td>${m.k.map(k => `<span class="kind">${esc(k)}</span>`).join(' ')}${m.m ? `<div class="muted" style="font-size:12px">${esc(m.m)}</div>` : ''}</td><td class="n">${m.g}</td><td class="muted" style="white-space:nowrap">${ago(m.t)}</td></tr>`;
        h += `</tbody></table>`;
      }
    }
    if (starred.length) h += `<h4>★ Starred (${starred.length})</h4><p>${starred.map(link).join(' · ')}</p>`;
    $('#modal-t').textContent = 'Mistake log';
    $('#modal-b').innerHTML = h;
    $('#modal').hidden = false; $('#modal-x').focus();
  }
  function toggleStar() {
    if (!Q) return;
    PR.update(Q.id, { star: !PR.get(Q.id).star });
    renderHeader(); renderIndex(); renderDesc();
  }

  // ---------------- evaluate & comments ----------------
  function runEvaluate() {
    if (Q.workspace) { runMyTest(); return; }   // a workspace has no tests: Evaluate = run my main()
    saveAll(false);
    const code = {}; for (const f of editable(Q)) code[f.name] = ED.get(f.name);
    showRight();
    $('#comments').innerHTML = '<pre>Evaluating…</pre>';
    $('#sec-comments').open = true;
    setTimeout(() => {
      let res;
      try { res = evaluate(Q, code); }
      catch (e) { console.error(e); res = { internal: String(e && e.message || e), results: [] }; }
      res.code = code;
      lastEval = res; cache.set(Q.id, res);
      if (!res.internal) {
        const rec = PR.get(Q.id), prev = rec.st || { best: 0 };
        const g = res.compile ? 0 : res.grade;
        const c = classify(res);
        const mist = (rec.mist || []).concat([{ t: Date.now(), g, k: c.kinds, m: c.msg.slice(0, 160) }]).slice(-20);
        PR.update(Q.id, { st: { best: Math.max(prev.best || 0, g), last: g }, mist });
      }
      renderComments(); renderHeader(); renderProgress(); renderIndex(); renderDesc();
      if (res.compile) { if (code[res.compile.file] !== undefined) { openFile(res.compile.file); ED.mark(res.compile.line, 'ace-errl'); } }
      if (vizOn && !pred) { const i = pickVizTest(); if (i >= 0) openViz(i); else closeViz(); }
    }, 20);
  }
  // ---------- Auto-Doctor rendering ----------
  const docText = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>');
  function docBlock(list, testKey) {
    if (!list || !list.length) return '';
    return `<div class="doctor"><div class="dh">🩺 Diagnosis</div><ul>${list.map(f => `<li><div class="dt">${docText(f.text)}</div>${(f.file && f.line && (fobj(f.file) || f.file === 'tester.cpp')) || (f.step !== null && f.step !== undefined && testKey !== undefined) ? `<div class="da">${f.file && f.line && fobj(f.file) ? `<button class="lnk" type="button" data-goto="${esc(f.file)}:${f.line}">Go to line ${f.line}</button>` : ''}${f.step !== null && f.step !== undefined && testKey !== undefined ? `<button class="lnk" type="button" data-vstep="${testKey}:${f.step}">Show this step in the visualizer</button>` : ''}</div>` : ''}</li>`).join('')}</ul></div>`;
  }
  function doctorFor(R) {
    if (!R || R.compile || R.internal || !R.results) return;
    if (!R.diag) { try { R.diag = R.results.map((x, i) => x.status === 'pass' ? [] : DOCTOR.diagnose(Q, R, i)); R.dsum = DOCTOR.summary(Q, R); } catch (e) { console.error(e); R.diag = []; R.dsum = []; } }
  }
  function runMyTest() {
    saveAll(false);
    const code = {}; for (const f of editable(Q)) code[f.name] = ED.get(f.name);
    const src = ED.get(MYF);
    showRight();
    $('#sec-comments').open = true;
    let r;
    try { r = runCustom(Q, code, src); } catch (e) { console.error(e); r = { internal: String(e && e.message || e) }; }
    r.code = code; r.src = src; myRun = r; showMy = true;
    renderComments();
    if (r.compile) { const fn = r.compile.file === 'tester.cpp' ? MYF : r.compile.file; if (fobj(fn)) { openFile(fn); ED.mark(r.compile.line, 'ace-errl'); } }
    if (vizOn && !pred && r.trace && r.trace.length) openViz('my');
  }
  function myBlock() {
    const r = myRun; if (!r || !showMy) return '';
    let h = `<div class="myblock"><div class="myh"><b>▶ My test</b> <span class="muted">(my_test.cpp — not graded)</span><button class="lnk" type="button" data-myclose="1">hide</button></div>`;
    if (r.internal) return h + `<pre class="cerr">Internal error: ${esc(r.internal)}</pre></div>`;
    if (r.compile) { const fn = r.compile.file === 'tester.cpp' ? MYF : r.compile.file; return h + `<pre class="cerr">${esc(fn)}:${r.compile.line}: error: ${esc(r.compile.msg)}</pre></div>`; }
    h += `<div class="io"><div class="io-h">--- Program output ---</div><pre>${esc(r.output || '') || '<span class="muted">(no output)</span>'}</pre></div>`;
    if (r.crash) { const fn = r.crash.file === 'tester.cpp' ? MYF : r.crash.file; h += `<pre class="cerr">${r.status === 'timeout' ? 'Program timeout' : r.crash.kind === 'exception' ? 'Program terminated by an uncaught exception' : 'Program terminated'}\n${esc(fn || '')}${r.crash.line ? ':' + r.crash.line : ''}: ${esc(r.crash.msg)}</pre>`; }
    if (r.leak) h += `<div class="tline fail">MEMORY LEAK:</div><div class="memcheck"><pre>${esc(r.leak)}</pre></div>`;
    for (const c of r.issues || []) h += `<div class="cons-v">Constraint: ${esc(c)}</div>`;
    if (!r.crash && !r.leak) h += `<div class="tline pass">Finished normally, no leak.</div>`;
    else if (!examMode()) { if (!r.diag) { try { const RR = { results: [Object.assign({}, r, { status: r.status === 'pass' ? 'fail' : r.status, outOk: true })], code: Object.assign({}, r.code, { 'tester.cpp': r.src }) }; r.diag = DOCTOR.diagnose(Q, RR, 0); } catch (e) { r.diag = []; } } }
    if (r.trace && r.trace.length && !examMode()) h += `<button class="vlink" type="button" data-viz="my">Visualize my test</button>`;
    return h + `</div>`;
  }
  function firstDiff(got, exp) { const g = normOut(got).split('\n'), e = normOut(exp).split('\n'); for (let i = 0; i < Math.max(g.length, e.length); i++) if (g[i] !== e[i]) return i; return -1; }
  function expLines(got, exp) { const k = firstDiff(got, exp), e = normOut(exp).split('\n'); return e.map((l, i) => i === k ? `<span class="efirst">${esc(l) || ' '}</span>` : esc(l)).join('\n'); }
  function diffLines(got, exp) {
    const g = normOut(got).split('\n'), e = normOut(exp).split('\n');
    const k = firstDiff(got, exp);
    return g.map((l, i) => `<span class="${i >= e.length ? 'bad' : l !== e[i] ? 'bad' : ''}${i === k ? ' first' : ''}">${esc(l) || ' '}</span>${i === k ? '<span class="fmark"> ◀ first difference (line ' + (k + 1) + ')</span>' : ''}`).join('\n') + (g.length < e.length ? '\n<span class="miss">' + esc('(output ends here; ' + (e.length - g.length) + ' more line(s) expected)') + '</span>' : '');
  }
  function renderComments() {
    const box = $('#comments');
    const exam = examMode();
    const top = myBlock() + (exam ? '<div class="exambar">Exam mode: grade-only feedback (no messages, no visualizer). Toggle it off in the toolbar.</div>' : '');
    if (!lastEval && Q.workspace) { box.innerHTML = top + `<pre>Your own workspace — no tests, no solution.\nWrite a main() in my_test.cpp, then press Evaluate or ▶ Run my test.\nThe output appears here; Visualize steps through the run.</pre>`; return; }
    if (!lastEval) { box.innerHTML = top + `<pre>Click Evaluate (☑) or press Ctrl+Enter to run the ${Q.tests.length} tests.\nEach test runs its own tester.cpp main() against your files.\nTo try your own input, open my_test.cpp and press ▶ Run my test.</pre>`; return; }
    const R = lastEval;
    if (R.internal) { box.innerHTML = top + `<pre class="cerr">Internal error in the evaluator: ${esc(R.internal)}\nTry simplifying the construct on the reported line.</pre>`; return; }
    if (R.compile) {
      const c = R.compile;
      box.innerHTML = top + `<div class="grade">Proposed grade: <b>0</b> / 100</div><pre class="cerr">The compilation or preparation of execution has failed\n\n${esc(c.file || '')}:${c.line}: error: ${esc(c.msg)}</pre>` + (R.code && R.code[c.file] !== undefined ? `<button class="vlink" type="button" data-goto="${esc(c.file)}:${c.line}">Go to ${esc(c.file)}:${c.line}</button>` : '');
      return;
    }
    const n = R.results.length, ok = R.passed;
    if (!exam) doctorFor(R);
    let h = top + `<div class="grade">Proposed grade: <b>${R.grade}</b> / 100</div>`;
    if (R.parts && !exam) h += `<table class="parts">${R.parts.map((p, k) => `<tr class="${p.ok === p.n ? 'pok' : p.ok ? 'phalf' : 'pno'}"><td>${esc(p.t)}</td><td>${p.ok}/${p.n} tests</td><td><b>${p.pts}</b> / ${p.w}</td></tr>`).join('')}</table>`;
    if (R.grade === 100 && !exam && !Q.workspace && Q.files.some(f => !f.locked && f.solution)) h += `<button class="vlink" type="button" data-cmp="1">Compare your code with the reference solution</button>`;

    const line = `| ${n} tests run/ ${ok} tests passed |`;
    h += `<pre class="summary">+${'-'.repeat(line.length - 2)}+\n${line}\n+${'-'.repeat(line.length - 2)}+</pre>`;
    const partOf = i => R.parts && Q.parts ? Q.parts.findIndex(p => p.tests.includes(i)) : -1;
    R.results.forEach((r, i) => {
      const pass = r.status === 'pass';
      if (R.parts && !exam && partOf(i) >= 0 && (i === 0 || partOf(i - 1) !== partOf(i))) h += `<div class="phead">${esc(Q.parts[partOf(i)].t)}</div>`;
      h += `<div class="tblock"><span class="ttitle">Test ${i + 1}: ${esc(r.name)}</span><div class="tline">RESULT:</div><div class="tline ${pass ? 'pass' : 'fail'}">tc${i + 1}: ${pass ? 'PASS' : 'FAIL'}</div>`;
      if (!pass) {

        if (r.status === 'crash' || r.status === 'timeout') {
          const head = r.status === 'timeout' ? 'Program timeout' : r.crash.kind === 'exception' ? 'Program terminated by an uncaught exception' : 'Program terminated: ' + esc(r.crash.kind === 'segfault' ? 'Segmentation fault' : 'runtime error');
          if (exam) h += `<pre class="cerr">${r.crash.kind === 'exception' ? head : r.status === 'timeout' ? head : 'Segmentation fault (core dumped)'}</pre>`;
          else {
            h += `<pre class="cerr">${head}\n${esc(r.crash.file || '')}${r.crash.line ? ':' + r.crash.line : ''}: ${esc(r.crash.msg)}</pre>`;
            if (r.crash.file && R.code[r.crash.file] !== undefined && r.crash.line) h += `<button class="vlink" type="button" data-goto="${esc(r.crash.file)}:${r.crash.line}">Go to ${esc(r.crash.file)}:${r.crash.line}</button>`;
          }
        }
        const showIO = r.status === 'crash' || r.status === 'timeout' || !r.outOk;
        if (showIO) {
          if (r.status !== 'crash' && r.status !== 'timeout') h += `<div class="tline">Incorrect program output</div>`;
          h += `<div class="io"><div class="io-h">--- Input (tester.cpp: main) ---</div><pre>${esc(Q.tests[i].display || Q.tests[i].code.replace(/^ {4}/gm, ''))}</pre></div>`;
          h += `<div class="io"><div class="io-h">--- Program output ---</div><pre>${exam ? esc(normOut(r.output)) : diffLines(r.output, r.expected)}</pre></div>`;
          h += `<div class="io"><div class="io-h">--- Expected output (exact text) ---</div><pre>${exam ? esc(normOut(r.expected)) : expLines(r.output, r.expected)}</pre></div>`;
        }
        if (r.leak) h += exam ? `<div class="tline fail">MEMORY LEAK detected</div>` : `<div class="tline fail">MEMORY LEAK:</div><div class="memcheck"><pre>${esc(r.leak)}</pre></div>`;
        for (const c of r.issues) h += `<div class="cons-v">Constraint violated: ${esc(c)}</div>`;

      }
      if (!exam && r.trace && r.trace.length) h += `<button class="vlink" type="button" data-viz="${i}">Visualize test ${i + 1}</button>`;
      h += `</div>`;
    });
    box.innerHTML = h;
  }

  // ---------------- visualizer ----------------
  function pickVizTest() {
    if (!lastEval || lastEval.compile) return -1;
    const i = lastEval.results.findIndex(r => r.status !== 'pass' && r.trace && r.trace.length);
    if (i >= 0) return i;
    return lastEval.results.findIndex(r => r.trace && r.trace.length);
  }
  function toggleViz() {
    if (vizOn || pred) { closeViz(); return; }
    if (examMode()) { flash('Exam mode: visualizer off'); return; }
    vizOn = true; $('#tb-viz').classList.add('on');
    if (!lastEval) runEvaluate();
    else { const i = pickVizTest(); if (i >= 0) openViz(i); else showVizMsg(lastEval.compile ? 'Fix the compilation error first.' : 'No steps were recorded.'); }
  }
  function showVizMsg(msg) {
    $('#viz').hidden = false; $('#vsplit').hidden = false;
    $('#viz').innerHTML = `<div class="viz-h"><span class="ttl">Visualizer</span><span class="muted">${esc(msg)}</span><span class="tgrow"></span><button class="vb" type="button" data-v="close">✕</button></div>`;
    ED.resize();
  }
  function closeViz() {
    vizOn = false; $('#tb-viz').classList.remove('on');
    if (viz && viz.timer) clearInterval(viz.timer);
    viz = null; pred = null; $('#viz').hidden = true; $('#vsplit').hidden = true; ED.clearMark(); ED.resize();
  }
  function openViz(i) {
    pred = null; vizOn = true; $('#tb-viz').classList.add('on');
    const r = i === 'my' ? myRun : lastEval && lastEval.results[i];
    if (!r || !r.trace || !r.trace.length) { showVizMsg(i === 'my' ? 'No steps were recorded: your main() did not call the function under test.' : 'No steps recorded for this test.'); return; }
    if (viz && viz.timer) clearInterval(viz.timer);
    const meta = r.meta || {};
    const lay = VIZ.layout(r.trace, meta);
    const fp = VIZ.firstProblem(r.trace, meta, Q);
    const lastLost = new Map(); for (const st of r.trace) for (const x of st.recs) lastLost.set(x.id, !!x.lost);
    viz = { i, r, lay, meta, fp, realLeak: new Set([...lastLost].filter(e => e[1]).map(e => e[0])), padl: VIZ.padFor(r.trace, meta), step: i === 'my' ? (fp ? fp.i : 0) : r.status !== 'pass' ? (fp ? fp.i : lastReturn(r.trace)) : 0, timer: null };
    const el = $('#viz'); el.hidden = false; $('#vsplit').hidden = false;
    el.innerHTML = `<div class="viz-h" tabindex="0">
        <span class="ttl">Visualizer</span>
        <select id="viz-test" aria-label="Test">${(lastEval && !lastEval.compile ? lastEval.results : []).map((x, k) => `<option value="${k}"${k === i ? ' selected' : ''}>${x.status === 'pass' ? '✓' : '✗'} Test ${k + 1}: ${esc(x.name)}</option>`).join('')}${myRun && myRun.trace ? `<option value="my"${i === 'my' ? ' selected' : ''}>▶ My test (my_test.cpp)</option>` : ''}</select>
        <button class="vb" type="button" data-v="first" title="First step">⏮</button>
        <button class="vb" type="button" data-v="prev" title="Previous step (←)">◀</button>
        <button class="vb" type="button" data-v="play" title="Play">▶ play</button>
        <button class="vb" type="button" data-v="next" title="Next step (→)">▶</button>
        <button class="vb" type="button" data-v="last" title="Last step">⏭</button>
        <input type="range" id="viz-range" min="0" max="${r.trace.length - 1}" value="${viz.step}" aria-label="Step">
        <span class="step" id="viz-step"></span>
        ${canPredict(Q) ? `<button class="vb" type="button" data-v="predict" title="Draw the final arrows yourself, then compare with the correct result">🎯 Predict</button>` : ''}
        ${fp ? `<button class="vb warnb" type="button" data-v="problem" title="Jump to the step where the problem first appears">⚠ ${fp.why === 'leak' ? 'first leaked node' : fp.why === 'cycle' ? 'cycle appears' : fp.why === 'prev' ? 'prev/next disagree' : 'crash'}</button>` : ''}
        <button class="vb" type="button" data-v="cprev" title="Back to the previous call or return">⤺</button>
        <button class="vb" type="button" data-v="cnext" title="Jump to the next call or return (skips the steps inside a call)">⤻</button>
        <button class="vb${callsOn(r.trace) ? ' on' : ''}" type="button" data-v="calls" id="viz-callsb" title="Show the tree of function calls: who called whom, who is waiting, what each call returned">🌳</button>
        <button class="vb" type="button" data-v="close" title="Close">✕</button>
      </div>
      ${vizDoctor(i, r)}
      <div class="viz-note" id="viz-note"></div>
      <div class="viz-b"><div class="vcanvas" id="viz-canvas"></div><div class="vside"><div id="viz-frames"></div><div class="vout" id="viz-out"></div></div></div>
      <div class="legend"><span><i class="lg"></i>next / left / right</span><span><i class="lg prv"></i>prev</span><span><i class="lg chg"></i>changed in this step</span><span><i class="lg cyc"></i>cycle / bad prev</span><span><i class="lg lost"></i>leaked</span><span><i class="lg del"></i>deleted</span><span><b style="color:var(--err)">?</b> uninitialized</span></div>`;
    el.classList.toggle('tall', callsOn(r.trace));
    ED.resize();
    drawViz();
  }
  function vizDoctor(i, r) {
    if (examMode() || r.status === 'pass') return '';
    let list = [];
    try {
      if (i === 'my') { if (!r.diag) { const RR = { results: [Object.assign({}, r, { status: r.status === 'pass' ? 'fail' : r.status, outOk: true })], code: Object.assign({}, r.code, { 'tester.cpp': r.src }) }; r.diag = DOCTOR.diagnose(Q, RR, 0); } list = r.diag || []; }
      else { doctorFor(lastEval); list = (lastEval.diag && lastEval.diag[i]) || []; }
    } catch (e) { console.error(e); }
    if (!list.length) return '';
    const one = f => `${docText(f.text)}${f.step !== null && f.step !== undefined ? ` <button class="lnk" type="button" data-vgo="${f.step}">show step</button>` : ''}${f.file && f.line && fobj(f.file) ? ` <button class="lnk" type="button" data-goto="${esc(f.file)}:${f.line}">go to line</button>` : ''}`;
    return `<details class="vdoc"><summary>🩺 ${one(list[0])}</summary>${list.slice(1).map(f => `<div class="vdoc-i">${one(f)}</div>`).join('')}</details>`;
  }
  // the call tree is on by default when the trace really recurses; the 🌳 button overrides per browser
  function callsOn(tr) { const p = store.get('vizcalls', null); return p === null ? VIZ.callTree(tr).recursive : !!p; }
  function lastReturn(tr) { for (let k = tr.length - 1; k >= 0; k--) if (tr[k].retFrom && !tr[k].frames.some(f => !f.test && f !== tr[k].frames[tr[k].frames.length - 1])) return k; return tr.length - 1; }
  function drawViz() {
    const r = viz.r, tr = r.trace, s = tr[viz.step];
    const co = callsOn(tr);
    const out = VIZ.render(tr, viz.step, { meta: viz.meta, lay: viz.lay, P: Q, padl: viz.padl, badges: co ? VIZ.retBadges(tr, viz.step) : null });
    if (co) {
      const ct = VIZ.callsSVG(tr, viz.step);
      $('#viz-canvas').innerHTML = `<div class="vsplit2"><div class="vpane"><div class="vcap" title="click a box: the step where that call starts · click its value: the step where it returns">🌳 Calls <span class="muted"><b class="k-run">running</b> · <b class="k-wait">waiting</b> · <b class="k-done">returned</b></span></div><div class="vcalls">${ct.svg}</div></div><div class="vpane"><div class="vcap">Memory <span class="muted">· <b class="k-done">= v</b>: its call returned v</span></div><div class="vmem">${out.svg}</div></div></div>`;
      // shrink each picture to fit its pane (down to 45%), so the whole tree is visible without scrolling
      for (const pane of document.querySelectorAll('#viz-canvas .vcalls, #viz-canvas .vmem')) {
        const svg = pane.querySelector('svg'); if (!svg || !svg.viewBox || !svg.viewBox.baseVal) continue;
        const W = svg.viewBox.baseVal.width, H = svg.viewBox.baseVal.height; if (!W || !H) continue;
        const mem = pane.classList.contains('vmem');   // memory: fit the width only (stay readable), scroll down if needed
        const sc = mem ? Math.max(0.75, Math.min(1, (pane.clientWidth - 6) / W)) : Math.max(0.6, Math.min(1, (pane.clientWidth - 6) / W, (pane.clientHeight - 6) / H));
        svg.setAttribute('width', Math.round(W * sc)); svg.setAttribute('height', Math.round(H * sc));
      }
      const cur = document.querySelector('#viz-canvas .cbox.run, #viz-canvas .cbox.ret');
      if (cur) { const box = cur.getBoundingClientRect(), pane = document.querySelector('#viz-canvas .vcalls'), pb = pane.getBoundingClientRect(); if (box.right > pb.right || box.left < pb.left) pane.scrollLeft += box.left - pb.left - pb.width / 2; if (box.bottom > pb.bottom || box.top < pb.top) pane.scrollTop += box.top - pb.top - pb.height / 2; }
    } else $('#viz-canvas').innerHTML = (Q && Q.lab === 3 ? structView(s) : '') + out.svg;
    if (co && Q && Q.lab === 3) { const sv = structView(s); if (sv) { const m = document.querySelector('#viz-canvas .vmem'); if (m) m.insertAdjacentHTML('afterbegin', sv); } }
    $('#viz').classList.toggle('tall', co);
    $('#viz-range').value = viz.step;
    $('#viz-step').textContent = `step ${viz.step + 1}/${tr.length}` + (s.line && s.file ? ` · ${s.file}:${s.line}` : '');
    const prev = viz.step ? tr[viz.step - 1] : null;
    const newLost = s.recs.filter(x => x.lost && !(prev && prev.recs.find(y => y.id === x.id && y.lost)));
    const notes = [];
    if (s.err) notes.push(`<div class="n-err"><b>${s.errKind === 'exception' ? 'Uncaught exception' : s.errKind === 'timeout' ? 'Timeout' : 'Crash'}:</b> ${esc(s.err)}</div>`);
    const realL = newLost.filter(x => viz.realLeak.has(x.id)), tmpL = newLost.filter(x => !viz.realLeak.has(x.id));
    if (realL.length) notes.push(`<div class="n-lost">⚠ ${realL.map(x => '#' + x.id).join(', ')} became unreachable without being deleted — this is the moment the leak happens.</div>`);
    if (tmpL.length) notes.push(`<div class="n-note">${tmpL.map(x => '#' + x.id).join(', ')} has no pointer to it right now; it is reached again later, so this is not a leak.</div>`);
    if (out.badPrev && out.badPrev.length) notes.push(`<div class="n-cyc">↯ prev/next disagree: ${esc(out.badPrev.join(', '))}. Fine in the middle of an update, wrong when the function returns.</div>`);
    if (out.cycle) notes.push(`<div class="n-cyc">↻ The next-chain loops back to an earlier node (cycle). OK for a moment in the middle of a relink; a bug if it is still there when the function returns.</div>`);
    if (s.ev) notes.push(`<div class="n-ev">${esc(s.ev)}</div>`);
    if (s.note) notes.push(`<div class="n-note">${esc(s.note)}</div>`);
    $('#viz-note').innerHTML = notes.join('') || '<div class="n-note muted">—</div>';
    $('#viz-frames').innerHTML = VIZ.framesHTML(s, tr);
    $('#viz-out').innerHTML = s.out ? `<div class="oh">cout so far</div><pre>${esc(s.out)}</pre>` : '';
    // highlight in the editor (only if the file is open in the IDE and unchanged since the evaluation)
    const src = viz.i === 'my' ? myRun : lastEval;
    const file = viz.i === 'my' && s.file === 'tester.cpp' ? MYF : s.file;
    const qf = fobj(file);
    const same = qf && (qf.locked || (qf.mine ? ED.get(MYF) === myRun.src : src && src.code && ED.get(file) === src.code[file]));
    if (file && s.line && same) {
      if (activeFile !== file) openFile(file);
      ED.mark(s.line, s.err ? 'ace-errl' : 'ace-exec');
    } else ED.clearMark();
  }
  // spring layout (deterministic): connected vertices pull together, all vertices push apart; islands stay separate
  const LAYOUT = new Map();
  function forceLayout(n, out, W, H) {
    const P = Array.from({ length: n }, (x, i) => [W / 2 + Math.cos(2 * Math.PI * i / n - Math.PI / 2) * W * 0.35, H / 2 + Math.sin(2 * Math.PI * i / n - Math.PI / 2) * H * 0.35]);
    const E = []; out.forEach((l, u) => l.forEach(e => { if (typeof e.to === 'number' && e.to >= 0 && e.to < n && e.to !== u) E.push([u, e.to]); }));
    const k = Math.sqrt(W * H / Math.max(n, 1)) * 0.75;
    for (let it = 0; it < 220; it++) {
      const D = P.map(() => [0, 0]), t = 18 * (1 - it / 220) + 0.5;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1]; let d = Math.hypot(dx, dy) || 0.01; if (d > 3 * k) continue; const f = k * k / d / d; D[i][0] += dx * f; D[i][1] += dy * f; D[j][0] -= dx * f; D[j][1] -= dy * f; }
      for (const [u, v] of E) { const dx = P[u][0] - P[v][0], dy = P[u][1] - P[v][1], d = Math.hypot(dx, dy) || 0.01, f = d / k; D[u][0] -= dx * f; D[u][1] -= dy * f; D[v][0] += dx * f; D[v][1] += dy * f; }
      for (let i = 0; i < n; i++) { D[i][0] += (W / 2 - P[i][0]) * 0.09; D[i][1] += (H / 2 - P[i][1]) * 0.09; const d = Math.hypot(D[i][0], D[i][1]) || 1; P[i][0] += D[i][0] / d * Math.min(d, t); P[i][1] += D[i][1] / d * Math.min(d, t); }
    }
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return P.map(p => [36 + (x1 > x0 ? (p[0] - x0) / (x1 - x0) : 0.5) * (W - 72), 34 + (y1 > y0 ? (p[1] - y0) / (y1 - y0) : 0.5) * (H - 60)]);
  }
  // ---------- structure view: hash tables (slots) and graphs (vertices + edges), drawn from the memory snapshot ----------
  function structView(s) {
    const R = new Map(s.recs.map(x => [x.id, x]));
    const V = x => !x ? undefined : x.r !== undefined ? R.get(x.r) : x.s !== undefined ? x.s : x.v;
    const top = s.frames.length ? s.frames[s.frames.length - 1] : null;
    const locals = new Map(); if (top && top.vars) for (const v of top.vars) locals.set(v.n, v);
    const lv = n => locals.has(n) ? V(locals.get(n).v) : undefined;
    const curIdx = ['i', 'at', 'idx', 'pos', 'slot', 'probe', 'h', 'j'].map(lv).find(x => typeof x === 'number');
    const parts = [];
    const E = t => esc(String(t));
    // 1) open addressing: a vector of objects with a 'state' / 'info' field
    for (const r of s.recs) {
      if (r.k !== 'adt' || r.c !== 'vector' || !r.items || !r.items.length || r.d) continue;
      const first = V(r.items[0]);
      if (!first || first.k !== 'obj' || !first.f || !(('state' in first.f) || ('info' in first.f))) continue;
      const owner = r.own ? R.get(r.own) : null;
      const slots = r.items.map(x => { const o = V(x); const st = o && o.f ? V(o.f.state || o.f.info) : 0; const key = o && o.f ? V(o.f.key || o.f.element) : ''; const val = o && o.f && o.f.value ? V(o.f.value) : undefined; return { st, key, val }; });
      const active = slots.filter(x => x.st === 1).length, del = slots.filter(x => x.st === 2).length;
      const showVal = slots.some(x => x.st === 1 && x.val !== undefined && typeof x.val !== 'object');
      const hf = [...s.frames].reverse().find(f => f.fn && /Table::/.test(f.fn) && !/::(print|keys)$/.test(f.fn.replace(/ \(.*\)$/, '')));
      const inThis = !!(hf && owner);
      const hIdx = hf && hf.vars ? ['i', 'at', 'idx', 'pos', 'slot', 'probe', 'j'].map(n => { const v = hf.vars.find(x => x.n === n); return v ? V(v.v) : undefined; }).find(x => typeof x === 'number') : undefined;
      const curIdx2 = hIdx;
      const big = !!inThis, w = big ? 54 : 34, H = big ? (showVal ? 74 : 60) : 46, perRow = Math.min(slots.length, big ? 13 : 24), rows = Math.ceil(slots.length / perRow);
      let svg = `<svg viewBox="0 0 ${perRow * w + 8} ${rows * (H + 6)}" style="width:100%;max-width:${perRow * w + 8}px">`;
      slots.forEach((sl, i) => {
        const x = 4 + (i % perRow) * w, y = Math.floor(i / perRow) * (H + 6) + 14, hot = inThis && curIdx2 === i;
        const fill = sl.st === 1 ? '#e6efff' : sl.st === 2 ? '#eceef1' : '#fff';
        svg += `<rect x="${x}" y="${y}" width="${w - 5}" height="${H - 18}" rx="4" fill="${fill}" stroke="${hot ? '#d9822b' : '#9aa3ad'}" stroke-width="${hot ? 3 : 1.1}"/><text x="${x + (w - 5) / 2}" y="${y - 4}" text-anchor="middle" font-size="10" fill="#6b7480">${i}</text>`;
        svg += `<text x="${x + (w - 5) / 2}" y="${y + (big ? 18 : 17)}" text-anchor="middle" font-size="${big ? 12 : 10}" fill="${sl.st === 2 ? '#6b7480' : '#1d2329'}">${sl.st === 1 ? E(String(sl.key).slice(0, big ? 7 : 4)) : sl.st === 2 ? '✕' : ''}</text>`;
        if (big && showVal && sl.st === 1) svg += `<text x="${x + (w - 5) / 2}" y="${y + 36}" text-anchor="middle" font-size="10" fill="#2f6fe0">${E(String(sl.val).slice(0, 7))}</text>`;
      });
      svg += '</svg>';
      parts.push(`<div class="sv${big ? ' svbig' : ''}"><div class="svh">🔑 ${E(owner ? (owner.l || owner.c) : r.l || 'table')} — ${slots.length} slots · ${active} active · ${del} deleted · load ${(active / slots.length).toFixed(2)}${inThis && typeof curIdx2 === 'number' ? ` · <span class="svhot">${E(hf.fn.replace(/ \(.*\)$/, ''))}: slot ${curIdx2}</span>` : ''}</div>${svg}<div class="svk"><span class="k1">ACTIVE</span><span class="k2">DELETED ✕</span><span class="k0">EMPTY</span></div></div>`);
    }
    // 1b) pointer table: vector<Node*> — NULL = never used, a shared dummy node (another pointer member) = removed
    const PT = new Map();
    for (const r of s.recs) {
      if (r.k !== 'obj' || !r.f || r.d) continue;
      for (const fk in r.f) {
        const tv = V(r.f[fk]);
        if (!tv || tv.k !== 'adt' || tv.c !== 'vector' || !tv.items || !tv.items.length) continue;
        if (!tv.items.every(x => x && (x.n || x.p !== undefined))) continue;
        let dummyId = null; for (const k in r.f) if (k !== fk && r.f[k] && r.f[k].p !== undefined) { dummyId = r.f[k].p; break; }
        if (dummyId === null) continue;
        let ok = true;
        const slots = tv.items.map(x => {
          if (x.n) return { st: 0 };
          if (x.p === dummyId) return { st: 2 };
          const o = R.get(x.p); if (!o || !o.f) { ok = false; return { st: 0 }; }
          let key = null, fol = null;
          for (const k in o.f) { const fv = o.f[k]; if (key === null && fv && fv.s !== undefined) key = fv.s; const lv2 = V(fv); if (!fol && lv2 && lv2.k === 'adt' && lv2.c === 'vector' && lv2.items && lv2.items.every(y => y && y.s !== undefined)) fol = lv2.items.map(y => y.s); }
          if (key === null) ok = false;
          return { st: 1, key, fol: fol || [] };
        });
        if (!ok) continue;
        PT.set(r.id, { fk, slots });
        const active = slots.filter(x => x.st === 1).length, del = slots.filter(x => x.st === 2).length;
        const mine = top && top.self === r.id;
        const hot = mine ? ['i', 'j', 'idx', 'index', 'slot', 'pos', 'probe'].map(lv).find(x => typeof x === 'number') : undefined;
        const w = 64, Hh = 46, perRow = Math.min(slots.length, 6), rows = Math.ceil(slots.length / perRow);
        let svg = `<svg viewBox="0 0 ${perRow * w + 8} ${rows * (Hh + 6)}" style="width:100%;max-width:${perRow * w + 8}px">`;
        slots.forEach((sl, i) => {
          const x = 4 + (i % perRow) * w, y = Math.floor(i / perRow) * (Hh + 6) + 14, h = hot === i;
          svg += `<rect x="${x}" y="${y}" width="${w - 5}" height="${Hh - 18}" rx="4" fill="${sl.st === 1 ? '#e6efff' : sl.st === 2 ? '#eceef1' : '#fff'}" stroke="${h ? '#d9822b' : '#9aa3ad'}" stroke-width="${h ? 3 : 1.1}"/><text x="${x + (w - 5) / 2}" y="${y - 4}" text-anchor="middle" font-size="10" fill="#6b7480">${i}</text>`;
          svg += `<text x="${x + (w - 5) / 2}" y="${y + 18}" text-anchor="middle" font-size="${sl.st === 1 ? 11 : 9}" fill="${sl.st === 1 ? '#1d2329' : '#8a929c'}">${sl.st === 1 ? E(String(sl.key).slice(0, 8)) : sl.st === 2 ? 'DUMMY' : 'NULL'}</text>`;
        });
        svg += '</svg>';
        parts.push(`<div class="sv${mine ? ' svbig' : ''}"><div class="svh">🔑 ${E(r.l || r.c)}.${E(fk)} — ${slots.length} slots · ${active} users · ${del} DUMMY · size/capacity ${(active / slots.length).toFixed(2)}${typeof hot === 'number' ? ` · <span class="svhot">slot ${hot}</span>` : ''}</div>${svg}<div class="svk"><span class="k1">user</span><span class="k2">DUMMY (removed: search goes on)</span><span class="k0">NULL (search stops)</span></div></div>`);
        break;
      }
    }
    // 2) separate chaining: a vector of lists
    for (const r of s.recs) {
      if (r.k !== 'adt' || r.c !== 'vector' || !r.items || !r.items.length || r.d) continue;
      const b0 = V(r.items[0]); if (!b0 || b0.k !== 'adt' || b0.c !== 'list') continue;
      const B = r.items.map(x => { const l = V(x); return l && l.items ? l.items.map(y => { const o = V(y); return o && o.k === 'obj' && o.f ? (o.f.first ? V(o.f.first) : o.f.key ? V(o.f.key) : '?') : o; }) : []; });
      parts.push(`<div class="sv"><div class="svh">🪣 ${E(r.l || 'buckets')} — ${B.length} buckets · ${B.reduce((a, b) => a + b.length, 0)} keys · longest chain ${Math.max(...B.map(b => b.length))}</div><div class="svchain">${B.map((b, i) => `<div><span class="ci">${i}</span>${b.map(k => `<span class="ck">${E(k)}</span>`).join('<span class="ca">→</span>')}</div>`).join('')}</div></div>`);
    }
    // 3) graphs: obj with adj (vector of vectors) or verts (vector of objects with vertList)
    for (const r of s.recs) {
      if (r.k !== 'obj' || !r.f || r.d) continue;
      let n = 0, out = [], names = null, pos = null, directed = false, slotMap = null, capN = 0;
      const adjR = r.f.adj ? V(r.f.adj) : null, vertsR = r.f.verts ? V(r.f.verts) : null;
      if (adjR && adjR.k === 'adt' && adjR.items) {
        n = adjR.items.length;
        out = adjR.items.map(x => { const l = V(x); return l && l.items ? l.items.map(y => { const o = V(y); return o && o.k === 'obj' && o.f ? { to: V(o.f.to), w: o.f.weight ? V(o.f.weight) : o.f.w ? V(o.f.w) : null } : { to: o, w: null }; }) : []; });
        const nm = r.f.names ? V(r.f.names) : null; if (nm && nm.items && nm.items.length === n) names = nm.items.map(V);
        directed = r.f.directed ? !!V(r.f.directed) : false;
      } else if (vertsR && vertsR.k === 'adt' && vertsR.items && vertsR.items.length && (() => { const o = V(vertsR.items[0]); return o && o.f && o.f.vertList; })()) {
        n = vertsR.items.length;
        out = vertsR.items.map(x => { const o = V(x); const l = V(o.f.vertList); return l && l.items ? l.items.map(y => ({ to: V(y), w: null })) : []; });
        pos = vertsR.items.map(x => { const o = V(x); const c = o.f.coords ? V(o.f.coords) : null; return c && c.cells ? [V(c.cells[0]) + 0.55 * V(c.cells[2]), V(c.cells[1]) + 0.35 * V(c.cells[2])] : null; });   // oblique 3D → 2D
        if (pos.some(p => !p || typeof p[0] !== 'number')) pos = null;
      } else if (PT.has(r.id) && PT.get(r.id).slots.some(x => x.st === 1 && x.fol.length)) {   // pointer table: users + follows lists
        const T = PT.get(r.id); slotMap = [];
        T.slots.forEach((x, i) => { if (x.st === 1) slotMap.push(i); });
        n = slotMap.length; names = slotMap.map(i => T.slots[i].key);
        const at = new Map(names.map((nm, k) => [nm, k]));
        out = slotMap.map(i => T.slots[i].fol.filter(nm => at.has(nm)).map(nm => ({ to: at.get(nm), w: null })));
        directed = true; capN = T.slots.length;
      } else continue;
      if (!n) continue;
      const W = 560, Hh = n > 12 ? 300 : 240;
      const sig = n + ':' + out.map(l => l.map(e => e.to).join(',')).join('|');
      let P = LAYOUT.get(sig);
      if (!P) { P = forceLayout(n, out, W, Hh); LAYOUT.set(sig, P); }
      // overlays from the running function's locals: vectors of length n, queue / stack of ids, current vertex
      const ov = {}; let qItems = null, qName = '';
      if (top && top.vars) for (const v of top.vars) {
        const x = V(v.v);
        if (x && x.k === 'adt' && x.items && x.c === 'vector' && slotMap && x.items.length === capN) ov[v.n] = slotMap.map(i => V(x.items[i]));
        else if (x && x.k === 'adt' && x.items && x.items.length === n && x.c === 'vector') ov[v.n] = x.items.map(V);
        if (x && x.k === 'adt' && (x.c === 'queue' || x.c === 'stack') && x.items) { qItems = x.items.map(V); if (slotMap) qItems = qItems.map(y => typeof y === 'number' && slotMap.indexOf(y) >= 0 ? slotMap.indexOf(y) : y); qName = `${v.n} (${x.c})`; }
        if (x && x.k === 'obj' && x.c === 'priority_queue' && x.f && x.f.h) { const hv = V(x.f.h); if (hv && hv.items) { qItems = hv.items.map(y => { const o = V(y); return o && o.f ? `${V(o.f.first)},${V(o.f.second)}` : o; }); qName = `${v.n} (priority_queue)`; } }
      }
      // arrays of size n, recognised by their TYPE and ORDER (not by their names): the first vector<bool> colours
      // the vertices green, the first numeric vector is written above each vertex (blue), the second below (brown)
      const ovK = Object.keys(ov), isNum = x => typeof x === 'number' || typeof x === 'bigint';
      const seenK = ovK.find(k => ov[k].every(x => typeof x === 'boolean'));
      const numK = ovK.filter(k => ov[k].every(isNum));
      const distK = numK[0], dist2K = numK[1];
      const curV = ['u', 'cur', 'curr', 'v', 'node', 's'].map(lv).map(x => slotMap && typeof x === 'number' ? slotMap.indexOf(x) : x).find(x => typeof x === 'number' && x >= 0 && x < n);
      const inQ = new Set((qItems || []).filter(x => typeof x === 'number'));
      const lab = i => names ? String(names[i]) : String(i), rr = n > 14 ? 13 : (names && names.some(x => String(x).length > 3) ? 22 : 17);
      let svg = `<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;max-width:${W}px"><defs><marker id="sva" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#9aa3ad"/></marker></defs>`;
      const drawn = new Set();
      out.forEach((l, u) => l.forEach(e => {
        const v = e.to; if (typeof v !== 'number' || v < 0 || v >= n) return;
        const key = directed ? u + '>' + v : Math.min(u, v) + '-' + Math.max(u, v); if (drawn.has(key)) return; drawn.add(key);
        const [x1, y1] = P[u], [x2, y2] = P[v]; const d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d;
        const hot = curV === u || (!directed && curV === v);
        svg += `<line x1="${x1 + ux * rr}" y1="${y1 + uy * rr}" x2="${x2 - ux * (rr + (directed ? 3 : 0))}" y2="${y2 - uy * (rr + (directed ? 3 : 0))}" stroke="${hot ? '#d9822b' : '#9aa3ad'}" stroke-width="${hot ? 2.4 : 1.4}"${directed ? ' marker-end="url(#sva)"' : ''}/>`;
        if (e.w !== null && e.w !== undefined && !directed) svg += `<text x="${(x1 + x2) / 2 + uy * 9}" y="${(y1 + y2) / 2 - ux * 9 + 4}" text-anchor="middle" font-size="10" fill="#6b7480">${E(e.w)}</text>`;
      }));
      for (let i = 0; i < n; i++) {
        const [x, y] = P[i]; const seen = seenK && ov[seenK][i] === true;
        const fill = curV === i ? '#d9822b' : inQ.has(i) ? '#fff1e0' : seen ? '#e3f5e1' : '#fff';
        svg += `<circle cx="${x}" cy="${y}" r="${rr}" fill="${fill}" stroke="${curV === i ? '#d9822b' : seen ? '#2a7d2a' : '#1d2329'}" stroke-width="${curV === i || seen ? 2.2 : 1.2}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="${rr > 18 ? 10 : 11}" font-weight="600" fill="${curV === i ? '#fff' : '#1d2329'}">${E(lab(i).slice(0, 8))}</text>`;
        const numTxt = dv => dv === 2147483647 || dv === -2147483648 ? (dv > 0 ? '∞' : '-∞') : String(dv);
        if (distK) svg += `<text x="${x}" y="${y - rr - 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#2f6fe0">${E(numTxt(ov[distK][i]))}</text>`;
        if (dist2K) svg += `<text x="${x}" y="${y + rr + 12}" text-anchor="middle" font-size="11" font-weight="700" fill="#9a5b13">${E(numTxt(ov[dist2K][i]))}</text>`;
      }
      svg += '</svg>';
      const legend = [seenK ? `<span class="k3">${seenK} = true</span>` : '', qItems ? '<span class="k4">in the queue / stack</span>' : '', typeof curV === 'number' ? '<span class="k5">current vertex</span>' : '', distK ? `<span class="k6">blue number above = ${distK}[ ]</span>` : '', dist2K ? `<span class="k7">brown number below = ${dist2K}[ ]</span>` : ''].filter(Boolean).join('');
      parts.push(`<div class="sv"><div class="svh">🕸 ${E(r.l || r.c)} — ${n} vertices${directed ? ' · directed' : ''}${top && top.fn ? ` · in ${E(top.fn.replace(/ \(.*\)$/, ''))}` : ''}</div>${svg}${qItems ? `<div class="svq"><span>${E(qName)}:</span>${qItems.length ? qItems.map(x => `<span class="ck">${E(typeof x === 'number' ? lab(x) : x)}</span>`).join('') : '<i>empty</i>'}</div>` : ''}<div class="svk">${legend}</div></div>`);
      break;   // one graph is enough
    }
    parts.sort((x, y) => (y.includes('svbig') ? 1 : 0) - (x.includes('svbig') ? 1 : 0) || (y.includes('🕸') ? 1 : 0) - (x.includes('🕸') ? 1 : 0));   // the structure being worked on first
    return parts.length ? `<div class="svwrap">${parts.join('')}</div>` : '';
  }
  // never fail silently: a script error shows a bar instead of a blank page
  window.addEventListener('error', e => { try { if (document.querySelector('.errbar')) return; const d = document.createElement('div'); d.className = 'errbar'; d.innerHTML = 'Something broke on this page: ' + esc(String(e.message || e.error || 'error').slice(0, 160)) + ' <button class="sbtn" type="button">Reload</button> <button class="sbtn" type="button">✕</button>'; d.querySelectorAll('button')[0].onclick = () => location.reload(); d.querySelectorAll('button')[1].onclick = () => d.remove(); document.body.appendChild(d); } catch (x) { } });
  let showRight = () => { };   // set in init: the results live in the right panel, so Evaluate opens it
  function vizGo(j) { viz.step = Math.max(0, Math.min(viz.r.trace.length - 1, j)); drawViz(); }
  function vizStop() { if (viz && viz.timer) { clearInterval(viz.timer); viz.timer = null; const b = document.querySelector('[data-v="play"]'); if (b) b.textContent = '▶ play'; } }

  // ---------------- predict the final picture ----------------
  function predictModel(q, ti) {
    const r = refRun(q); const t = r && r.results && r.results[ti];
    if (!t || !t.trace || !t.trace.length) return null;
    const tr = t.trace, meta = t.meta || {};
    let b = 0, a = lastReturn(tr);
    if (q.drill) { const g = gapSteps(q, tr); if (!g) return null; b = g[0]; a = g[1]; }
    const SB = tr[b], SA = tr[a];
    const B = new Map(SB.recs.map(x => [x.id, x])), A = new Map(SA.recs.map(x => [x.id, x]));
    const isN = x => x && x.k === 'obj' && meta[x.c] && meta[x.c].node;
    const alive = (m, id) => { const x = m.get(id); return !!(x && isN(x) && !x.d); };
    const tgt = v => (v && v.p !== undefined && v.p !== null) ? v.p : null;
    const dataOf = x => { if (!x || !x.f) return '?'; for (const k of ['data', 'item', 'element', 'value', 'key']) if (x.f[k] && x.f[k].p === undefined) return VIZ.valText(x.f[k]); return '#' + x.id; };
    const lay = VIZ.layout(tr, meta);
    const ids = [...new Set([...B.keys(), ...A.keys()])].filter(id => alive(B, id) || alive(A, id));
    if (!ids.length) return null;
    const nodes = ids.map(id => ({ id, label: dataOf(A.get(id) || B.get(id)), pos: lay.pos.get(id) || { c: 0, r: 0 }, inB: alive(B, id), delA: !alive(A, id), cls: (A.get(id) || B.get(id)).c }));
    const ptrF = cls => (meta[cls] ? meta[cls].fields.filter(f => f.ptr && f.base === cls).map(f => f.n) : []);
    const srcs = [];
    for (const n of nodes) if (!n.delA) for (const f of ptrF(n.cls)) {
      const bb = B.get(n.id), aa = A.get(n.id);
      srcs.push({ key: n.id + '.' + f, node: n.id, f, prv: f === 'prev', init: n.inB ? tgt(bb.f[f]) : null, real: tgt(aa.f[f]) });
    }
    const side = [];
    for (const x of SA.recs) {
      if (x.k !== 'obj' || isN(x) || !meta[x.c]) continue;
      for (const f of meta[x.c].fields) {
        if (!f.ptr || !(meta[f.base] && meta[f.base].node)) continue;
        const bx = B.get(x.id);
        const init = bx ? tgt(bx.f[f.n]) : null, real = tgt(x.f[f.n]);
        // dummy nodes (DList head/tail, List dummyHead) never move: label the node instead of offering a handle
        if (init !== null && init === real && (x.c === 'DList' || /dummy/i.test(f.n))) { const dn = nodes.find(n => n.id === real); if (dn) { dn.label = f.n; dn.dummy = true; continue; } }
        side.push({ key: 'o' + x.id + '.' + f.n, label: (x.l || x.c) + '.' + f.n, init, real });
      }
    }
    const tfB = SB.frames.find(f => f.test), tfA = SA.frames.find(f => f.test);
    if (tfB && tfA) for (const v of tfA.vars) {
      if (!v.ptr || !v.v || v.v.r !== undefined) continue;
      const vb = tfB.vars.find(w => w.n === v.n); if (!vb) continue;
      const i0 = tgt(vb.v), i1 = tgt(v.v);
      if (i0 !== i1 && (i1 === null || ids.includes(i1))) side.push({ key: 'v' + v.n, label: v.n + ' (main)', init: i0, real: i1 });
    }
    if (!q.drill) { const m = /^return from \S+ → (?:#(\d+)|(NULL|nullptr))/.exec(SA.note || ''); if (m) side.push({ key: 'ret', label: 'returns', init: null, real: m[1] ? +m[1] : null }); }
    return { tr, t, nodes, srcs, side, all: side.concat(srcs) };
  }
  function predictableTests(q) { const r = refRun(q); if (!r || !r.results) return []; return r.results.map((t, i) => i).filter(i => predictModel(q, i)); }
  function openPredict(ti) {
    const tests = predictableTests(Q);
    if (!tests.length) { showVizMsg('Nothing to predict for this question.'); return; }
    if (!tests.includes(ti)) ti = tests[0];
    if (viz && viz.timer) clearInterval(viz.timer);
    viz = null; vizOn = true; $('#tb-viz').classList.add('on'); ED.clearMark();
    const model = predictModel(Q, ti);
    pred = { ti, model, guess: new Map(model.all.map(s => [s.key, s.init])), del: new Set(), sel: null, checked: false };
    const el = $('#viz'); el.hidden = false; $('#vsplit').hidden = false;
    el.innerHTML = `<div class="viz-h"><span class="ttl">🎯 Predict</span>
        <select id="pred-test" aria-label="Test">${tests.map(k => `<option value="${k}"${k === ti ? ' selected' : ''}>Test ${k + 1}: ${esc(Q.tests[k].name)}</option>`).join('')}</select>
        <span class="muted">${Q.drill ? 'state after your lines' : 'state when the function returns'} (correct code)</span>
        <span class="tgrow"></span><button class="vb" type="button" data-v="close" title="Close">✕</button></div>
      <div class="pwrap"><div class="pbar" id="pbar2"></div><div class="pboard" id="pboard"></div></div>`;
    ED.resize(); drawPredict();
  }
  function drawPredict() {
    const P = pred, M = P.model;
    const LW = M.side.length ? 130 : 20, CW2 = 124, RH2 = 150, BW = 66, BH = 32, TOP = 104;
    const maxC = Math.max(0, ...M.nodes.map(n => n.pos.c)), maxR = Math.max(0, ...M.nodes.map(n => n.pos.r));
    const nx2 = n => LW + 30 + n.pos.c * CW2, ny2 = n => TOP + n.pos.r * RH2;
    const W = LW + 60 + (maxC + 1) * CW2, H = Math.max(TOP + maxR * RH2 + BH + 110, TOP + M.side.length * 44 + 10);
    const byId2 = new Map(M.nodes.map(n => [n.id, n]));
    const dll = M.srcs.some(s => s.prv);
    const hpos = s => {
      if (s.node === undefined) { const i = M.side.indexOf(s); return { x: LW - 8, y: TOP + 12 + i * 44 }; }
      const n = byId2.get(s.node); return s.prv ? { x: nx2(n), y: ny2(n) + 24 } : { x: nx2(n) + BW, y: ny2(n) + (dll ? 9 : 16) };
    };
    const path = (s, to, cls) => {
      const h = hpos(s);
      if (to === null) return `<line x1="${h.x}" y1="${h.y}" x2="${h.x + (s.prv ? -14 : 14)}" y2="${h.y}" stroke="currentColor" class="a ${cls}" style="stroke-width:1.8"/><text class="nul ${cls}" x="${h.x + (s.prv ? -30 : 17)}" y="${h.y + 4}">∅</text>`;
      const n = byId2.get(to); if (!n) return '';
      const tx = s.prv ? nx2(n) + BW : nx2(n), ty = ny2(n) + (s.prv ? 24 : (dll ? 9 : 16));
      const dx = tx - h.x, sameRow = Math.abs(ty - h.y) < 2;
      let d;
      if (s.node !== undefined && sameRow && ((!s.prv && dx > 0 && dx <= CW2) || (s.prv && dx < 0 && -dx <= CW2))) d = `M${h.x},${h.y} L${tx + (s.prv ? 3 : -3)},${ty}`;
      else { const bend = (s.prv ? 1 : -1) * (34 + Math.min(60, Math.abs(dx) / 6)); const c1x = h.x + (s.prv ? -40 : 40), c2x = tx + (s.prv ? 40 : -40); d = `M${h.x},${h.y} C${c1x},${h.y + bend} ${c2x},${ty + bend} ${tx + (s.prv ? 3 : -3)},${ty}`; }
      return `<path class="a ${s.prv ? 'prv ' : ''}${cls}" d="${d}" marker-end="url(#pm-${cls || (s.prv ? 'prv' : 'ptr')})"/>`;
    };
    const mk = (id, col) => `<marker id="pm-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${col}"/></marker>`;
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${mk('ptr', 'var(--ptr)')}${mk('prv', 'var(--prv)')}${mk('ok', 'var(--ok)')}${mk('bad', 'var(--err)')}${mk('real', 'var(--ok)')}</defs>`;
    // arrows first (under boxes)
    for (const s of M.all) {
      const g = P.guess.get(s.key);
      if (!P.checked) svg += path(s, g, '');
      else { const ok = g === s.real; svg += path(s, g, ok ? 'ok' : 'bad'); if (!ok) svg += path(s, s.real, 'real'); }
    }
    for (const n of M.nodes) {
      const x = nx2(n), y = ny2(n), del = P.del.has(n.id);
      const delCls = P.checked && n.inB ? (del === n.delA ? ' ok' : ' bad') : '';
      svg += `<g class="pn tgt${del ? ' del' : ''}" data-n="${n.id}"><rect x="${x}" y="${y}" width="${BW}" height="${BH}" rx="3"/><text x="${x + BW / 2}" y="${y + 21}" text-anchor="middle"${n.dummy ? ' style="font-style:italic;fill:var(--muted)"' : ''}>${esc(n.label)}</text></g>`;
      if (n.dummy) { }
      else if (!n.inB) svg += `<text class="nul" x="${x}" y="${y - 5}">new</text>`;
      else svg += `<text class="x${del ? ' on' : ''}${delCls}" data-x="${n.id}" x="${x + BW - 4}" y="${y - 5}" text-anchor="end">${del ? '✕ deleted' : '✕'}</text>`;
      if (P.checked && n.inB && del !== n.delA) svg += `<text class="nul bad" x="${x}" y="${y + BH + 14}">${n.delA ? 'is deleted' : 'not deleted'}</text>`;
    }
    for (const s of M.side) { const h = hpos(s); svg += `<g class="pv"><rect x="6" y="${h.y - 12}" width="${LW - 20}" height="24" rx="3"/><text x="12" y="${h.y + 4}">${esc(s.label)}</text></g>`; }
    for (const s of M.all) { const h = hpos(s); svg += `<circle class="h${s.prv ? ' prv' : ''}${P.sel === s.key ? ' sel' : ''}" data-h="${s.key}" cx="${h.x}" cy="${h.y}" r="${P.sel === s.key ? 7 : 5.5}"><title>${esc(s.node !== undefined ? '#' + s.node + ' (' + byId2.get(s.node).label + ').' + s.f : s.label)}</title></circle>`; }
    svg += '</svg>';
    $('#pboard').innerHTML = svg;
    let bar;
    const selS = P.sel && M.all.find(s => s.key === P.sel);
    if (P.checked) {
      const nOk = M.all.filter(s => P.guess.get(s.key) === s.real).length;
      const dOk = M.nodes.filter(n => n.inB).every(n => P.del.has(n.id) === n.delA);
      const all = nOk === M.all.length && dOk;
      bar = `<span class="res ${all ? 'ok' : 'bad'}">${nOk} / ${M.all.length} arrows right${M.nodes.some(n => n.delA) || P.del.size ? ' · deletions ' + (dOk ? '✓' : '✗') : ''}</span><span class="muted">${all ? 'Exactly the final picture.' : 'Red = your arrow, dashed green = the real one.'}</span><button class="sbtn" type="button" data-p="edit">Edit again</button><button class="sbtn" type="button" data-p="reset">Start over</button>`;
    } else {
      bar = selS ? `<span>Now click the node <b>${esc(selS.node !== undefined ? byId2.get(selS.node).label + '.' + selS.f : selS.label)}</b> should point to, or</span><button class="sbtn" type="button" data-p="null">NULL</button><button class="sbtn" type="button" data-p="cancel">Cancel</button>`
        : `<span class="muted">Arrows start at the <b>before</b> state. Click a ● handle, then its new target. Mark deleted nodes with ✕.</span>`;
      bar += `<span class="tgrow"></span><button class="sbtn" type="button" data-p="reset">Reset</button><button class="sbtn primary" type="button" data-p="check">Check</button>`;
    }
    $('#pbar2').innerHTML = bar;
  }
  function predictClick(e) {
    if (!pred) return;
    const t = e.target;
    const pb = t.closest('[data-p]');
    if (pb) {
      const a = pb.dataset.p;
      if (a === 'null' && pred.sel) { pred.guess.set(pred.sel, null); pred.sel = null; }
      if (a === 'cancel') pred.sel = null;
      if (a === 'reset') { pred.guess = new Map(pred.model.all.map(s => [s.key, s.init])); pred.del.clear(); pred.sel = null; pred.checked = false; }
      if (a === 'check') { pred.checked = true; pred.sel = null; }
      if (a === 'edit') pred.checked = false;
      drawPredict(); return;
    }
    if (pred.checked) return;
    const h = t.closest('[data-h]'); if (h) { pred.sel = pred.sel === h.dataset.h ? null : h.dataset.h; drawPredict(); return; }
    const x = t.closest('[data-x]'); if (x) { const id = +x.dataset.x; if (pred.del.has(id)) pred.del.delete(id); else pred.del.add(id); drawPredict(); return; }
    const n = t.closest('[data-n]'); if (n && pred.sel) { pred.guess.set(pred.sel, +n.dataset.n); pred.sel = null; drawPredict(); }
  }

  // ---------------- course index ----------------
  function renderIndex() {
    const bb = document.getElementById('btn-bugs'); if (bb) bb.hidden = !BUGS().length;
    const q = ($('#filter').value || '').toLowerCase().trim();
    let h = '';
    for (const t of typeOrderFor(curLab())) {
      const fams = FAMILIES.filter(f => f.type === t);
      let th = '';
      for (const f of fams) {
        const qs = famQs(f.id).filter(x => (x.lab || 1) === curLab()); if (!qs.length) continue;
        const onlyStar = $('#f-star').checked, onlyTodo = $('#f-todo').checked;
        const shown = qs.filter(x => (!q || (x.title + ' ' + x.id + ' ' + f.title).toLowerCase().includes(q)) && (bugOn() ? BUG_SET.has(x.id) : x.type !== 'bugfix') && (!onlyStar || PR.get(x.id).star) && (!onlyTodo || !((statusOf(x.id) || {}).best === 100)));
        if (!shown.length) continue;
        const done = qs.filter(x => (statusOf(x.id) || {}).best === 100).length;
        th += `<div class="dfam"><span>${esc(f.title)}</span><span>${done}/${qs.length}</span></div>`;
        const si = siblingInfo(qs[0]);
        for (const x of shown) {
          const st = statusOf(x.id);
          const cls = st && st.best === 100 ? 'pass' : st ? 'tried' : '';
          const locked = si.locked(x);
          const sibl = x !== qs[0] && (x.lab || 1) !== 3;
          th += `<button class="ditem${sibl ? ' sib' : ''}${Q && x.id === Q.id ? ' on' : ''}" type="button" data-q="${x.id}"${locked ? ' data-locked="1"' : ''}><span class="st ${cls}">${cls === 'pass' ? '✓' : ''}</span><span>${sibl ? '↳ ' : ''}${esc(x.title)}</span>${PR.get(x.id).star ? '<span class="star" title="starred">★</span>' : ''}${locked ? '<span class="lock" title="Unlocks after the first question of the family">🔒</span>' : ''}</button>`;
          th += `<div class="early" data-early="${x.id}" hidden>Twisted sibling of “${esc(qs[0].title)}”. Solve that one first, or <button class="lnk" type="button" data-open="${x.id}">open it anyway</button>.</div>`;
        }
      }
      if (th) h += `<div class="dtype">${esc(TYPE_NAME[t])}</div>` + th;
    }
    $('#index').innerHTML = h || '<p class="muted" style="padding:12px">No question matches.</p>';
  }

  // ---------------- wiring ----------------
  function navigate(delta) {
    const L = navList(); let i = L.indexOf(Q.id);
    if (i < 0) {   // the open question is not in this list: continue from where it sits in the full order
      const pos = ORDER.indexOf(Q.id);
      const cand = delta > 0 ? L.find(id => ORDER.indexOf(id) > pos) : [...L].reverse().find(id => ORDER.indexOf(id) < pos);
      if (cand) { selectQuestion(cand); return; }
      i = delta > 0 ? L.length - 1 : 0;
    }
    const j = Math.max(0, Math.min(L.length - 1, i + delta));
    if (j !== i) { selectQuestion(L[j]); return; }
    // at an end of the list: jump to the first question not passed yet (wrapping), or say we are done
    const isDone = id => (statusOf(id) || {}).best === 100;
    const open = L.filter(id => !isDone(id) && id !== Q.id);
    const name = bugOn() ? 'Find the bug' : 'question';
    if (open.length) { const nxt = delta > 0 ? open[0] : open[open.length - 1]; flash(`End of the ${name} list — jumping to an unsolved one (${open.length} left)`); selectQuestion(nxt); }
    else flash(bugOn() ? 'Every bug fixed 🎉' : 'That was the last question');
  }
  function init() {
    $('#btn-index').addEventListener('click', () => { document.body.classList.toggle('drawer-open'); renderIndex(); });
    $('#btn-index-close').addEventListener('click', () => document.body.classList.remove('drawer-open'));
    $('#scrim').addEventListener('click', () => document.body.classList.remove('drawer-open'));
    $('#filter').addEventListener('input', renderIndex);
    $('#index').addEventListener('click', e => {
      const o = e.target.closest('[data-open]'); if (o) { selectQuestion(o.dataset.open); return; }
      const b = e.target.closest('[data-q]'); if (!b) return;
      if (b.dataset.locked) { const n = document.querySelector(`[data-early="${b.dataset.q}"]`); if (n) n.hidden = !n.hidden; return; }
      selectQuestion(b.dataset.q);
    });
    $('#filelist').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) openFile(b.dataset.f); });
    $('#ftabs').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) openFile(b.dataset.f); });
    $('#tb-save').addEventListener('click', () => saveAll(true));
    $('#tb-reset').addEventListener('click', () => {
      const f = fobj(activeFile);
      if (!f || f.locked) { flash('Read-only file'); return; }
      $('#modal-t').textContent = 'Reset ' + f.name + '?';
      $('#modal-b').innerHTML = `<p>Your version of <b>${esc(f.name)}</b> will be replaced with the starter code.</p><button class="sbtn primary" type="button" data-reset="${esc(f.name)}">Reset ${esc(f.name)}</button>`;
      $('#modal').hidden = false;
    });
    $('#tb-eval').addEventListener('click', runEvaluate);
    $('#tb-viz').addEventListener('click', toggleViz);
    $('#tb-hint').addEventListener('click', showHint);
    $('#tb-sol').addEventListener('click', showSolution);
    $('#tb-prev').addEventListener('click', () => navigate(-1));
    $('#tb-next').addEventListener('click', () => navigate(1));
    $('#desc').addEventListener('click', e => {
      const a = e.target.closest('[data-act]'); if (a) { if (a.dataset.act === 'hint') showHint(); else if (a.dataset.act === 'predict') openPredict(0); else if (a.dataset.act === 'bugline') checkBugLine(); else showSolution(); return; }
      const g = e.target.closest('[data-go]'); if (g) selectQuestion(g.dataset.go);
    });
    $('#comments').addEventListener('click', e => {
      const v = e.target.closest('[data-viz]'); if (v) { openViz(v.dataset.viz === 'my' ? 'my' : +v.dataset.viz); return; }
      if (e.target.closest('[data-myclose]')) { showMy = false; renderComments(); return; }
      const vs = e.target.closest('[data-vstep]');
      if (vs) { const [t, k] = vs.dataset.vstep.split(':'); if (examMode()) return; openViz(t === 'my' ? 'my' : +t); if (viz) { vizGo(+k); } return; }
      if (e.target.closest('[data-cmp]')) { showCompare(); return; }
      const g = e.target.closest('[data-goto]'); if (g) { const [f, l] = g.dataset.goto.split(':'); openFile(f); ED.goto(+l); }
    });
    $('#modal-x').addEventListener('click', () => { $('#modal').hidden = true; });
    $('#q-star').addEventListener('click', toggleStar);
    $('#tb-run').addEventListener('click', runMyTest);
    $('#tb-exam').addEventListener('click', () => setExam(!examMode()));
    setInterval(examClock, 1000);
    $('#btn-guide').addEventListener('click', showGuide);
    $('#btn-tactics').addEventListener('click', () => showTactics(''));
    $('#btn-learn').addEventListener('click', () => showLearn());
    $('#desc').addEventListener('click', e => { const t = e.target.closest('[data-tactic]'); if (t) { e.preventDefault(); showTactics(t.dataset.tactic); } const l = e.target.closest('[data-learn]'); if (l) { e.preventDefault(); showLearn(l.dataset.learn); } });
    $('#btn-bugs').addEventListener('click', () => setBugMode(!bugOn()));
    renderLabTabs();
    $('#labtabs').addEventListener('click', e => { const b = e.target.closest('[data-lab]'); if (b) setLab(+b.dataset.lab); });
    $('#tb-bugline').addEventListener('click', checkBugLine);
    $('#btn-bugs').classList.toggle('on', bugOn());
    if (examMode()) { $('#tb-exam').classList.add('on'); $('#tb-exam').setAttribute('aria-pressed', 'true'); $('#tb-viz').disabled = true; $('#tb-hint').disabled = true; }
    $('#btn-mist').addEventListener('click', showMistakes);
    $('#f-star').addEventListener('change', renderIndex);
    $('#f-todo').addEventListener('change', renderIndex);
    let noteT = null;
    $('#desc').addEventListener('input', e => {
      if (e.target.id !== 'note') return;
      const qid = Q.id, v = e.target.value; const st = $('#note-st'); if (st) st.textContent = '…';
      clearTimeout(noteT); noteT = setTimeout(() => { PR.update(qid, { note: v }); const s2 = $('#note-st'); if (s2 && Q.id === qid) s2.textContent = 'Saved'; }, 600);
    });
    $('#modal').addEventListener('click', e => {
      if (e.target.id === 'modal') { $('#modal').hidden = true; return; }
      const mq = e.target.closest('[data-mq]'); if (mq) { $('#modal').hidden = true; selectQuestion(mq.dataset.mq); return; }
      if (e.target.id === 'guide-ok') { $('#modal').hidden = true; return; }
      if (e.target.id === 'guide-plan') { showLearn(); return; }
      const l = e.target.closest('[data-load]'); if (l) { const f = Q.files.find(x => x.name === l.dataset.load); ED.set(f.name, f.solution); saveAll(false); openFile(f.name); $('#modal').hidden = true; return; }
      const r = e.target.closest('[data-reset]'); if (r) { const f = fobj(r.dataset.reset); ED.set(f.name, f.starter); saveAll(false); $('#modal').hidden = true; flash('Reset'); }
    });
    $('#viz').addEventListener('click', e => {
      if (pred) { if (e.target.closest('[data-v="close"]')) closeViz(); else predictClick(e); return; }
      const vg = e.target.closest('[data-vgo]'); if (vg) { e.preventDefault(); vizStop(); vizGo(+vg.dataset.vgo); return; }
      const gt = e.target.closest('[data-goto]'); if (gt) { e.preventDefault(); const [f, l] = gt.dataset.goto.split(':'); openFile(f); ED.goto(+l); return; }
      const b = e.target.closest('[data-v]'); if (!b) return;
      const a = b.dataset.v;
      if (a === 'close') { closeViz(); return; }
      if (a === 'predict') { openPredict(viz ? viz.i : 0); return; }
      if (!viz) return;
      if (a !== 'play') vizStop();
      if (a === 'first') vizGo(0); if (a === 'prev') vizGo(viz.step - 1); if (a === 'next') vizGo(viz.step + 1); if (a === 'last') vizGo(viz.r.trace.length - 1);
      if (a === 'problem' && viz.fp) vizGo(viz.fp.i);
      if (a === 'calls') { store.set('vizcalls', !callsOn(viz.r.trace)); b.classList.toggle('on', callsOn(viz.r.trace)); drawViz(); ED.resize(); drawViz(); return; }
      if (a === 'cnext' || a === 'cprev') {
        const ev = []; for (const c of VIZ.callTree(viz.r.trace).calls.values()) { ev.push(c.start); if (c.end !== null) ev.push(c.end); }
        ev.sort((x, y) => x - y);
        const j = a === 'cnext' ? ev.find(x => x > viz.step) : ev.filter(x => x < viz.step).pop();
        if (j !== undefined) vizGo(j);
      }
      if (a === 'play') {
        if (viz.timer) vizStop();
        else { if (viz.step >= viz.r.trace.length - 1) vizGo(0); b.textContent = '❚❚ pause'; viz.timer = setInterval(() => { if (viz.step >= viz.r.trace.length - 1) vizStop(); else vizGo(viz.step + 1); }, 650); }
      }
    });
    $('#viz').addEventListener('input', e => { if (e.target.id === 'viz-range') { vizStop(); vizGo(+e.target.value); } });
    $('#viz').addEventListener('change', e => { if (e.target.id === 'viz-test') openViz(e.target.value === 'my' ? 'my' : +e.target.value); if (e.target.id === 'pred-test') openPredict(+e.target.value); });
    $('#viz').addEventListener('keydown', e => { if (!viz) return; if (e.key === 'ArrowRight') { e.preventDefault(); vizStop(); vizGo(viz.step + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); vizStop(); vizGo(viz.step - 1); } });
    // ---------- panels: hide / resize / full screen (remembered) ----------
    const bodyEl = document.querySelector('.ide .body');
    const wide = () => window.innerWidth >= 1500;
    const paneW = (k, def) => { const v = store.get('pane-' + k + (wide() ? '-w' : '-n'), null); return v || def; };
    function applyPanes() {
      bodyEl.style.setProperty('--lw', paneW('l', wide() ? 220 : 170) + 'px');
      bodyEl.style.setProperty('--rw', paneW('r', wide() ? 460 : 360) + 'px');
      document.body.classList.toggle('nol', !!store.get('hide-l', false));
      document.body.classList.toggle('nor', !!store.get('hide-r', false));
      $('#tb-pl').classList.toggle('on', !store.get('hide-l', false)); $('#tb-pr').classList.toggle('on', !store.get('hide-r', false));
      $('#gut-l .gbtn').textContent = store.get('hide-l', false) ? '▶' : '◀'; $('#gut-r .gbtn').textContent = store.get('hide-r', false) ? '◀' : '▶';
      ED.resize(); if (viz) drawViz();
    }
    const togglePane = k => { store.set('hide-' + k, !store.get('hide-' + k, false)); applyPanes(); };
    showRight = () => { if (store.get('hide-r', false)) { store.set('hide-r', false); applyPanes(); } };
    $('#tb-pl').addEventListener('click', () => togglePane('l'));
    $('#tb-pr').addEventListener('click', () => togglePane('r'));
    for (const k of ['l', 'r']) {
      const g = $('#gut-' + k); let d = null;
      g.addEventListener('pointerdown', e => { if (e.target.closest('.gbtn')) return; if (store.get('hide-' + k, false)) return; d = { x: e.clientX, w: paneW(k, k === 'l' ? 210 : 400) }; g.classList.add('drag'); g.setPointerCapture(e.pointerId); });
      g.addEventListener('pointermove', e => { if (!d) return; const dx = e.clientX - d.x; const w = Math.max(k === 'l' ? 110 : 240, Math.min(window.innerWidth * 0.6, d.w + (k === 'l' ? dx : -dx))); store.set('pane-' + k + (wide() ? '-w' : '-n'), Math.round(w)); bodyEl.style.setProperty(k === 'l' ? '--lw' : '--rw', Math.round(w) + 'px'); ED.resize(); });
      g.addEventListener('pointerup', () => { if (d) { d = null; g.classList.remove('drag'); if (viz) drawViz(); } });
      g.querySelector('.gbtn').addEventListener('click', () => togglePane(k));
      g.addEventListener('dblclick', () => togglePane(k));
    }
    function setFS(on) {
      document.body.classList.toggle('fs', on);
      $('#tb-fs').classList.toggle('on', on);
      try { if (on && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => { }); } catch (e) { }
      setTimeout(() => { ED.resize(); if (viz) drawViz(); }, 60);
    }
    $('#tb-fs').addEventListener('click', () => setFS(!document.body.classList.contains('fs')));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('fs')) setFS(false); });
    document.addEventListener('keydown', e => { if (e.altKey && e.key === '1') { e.preventDefault(); togglePane('l'); } if (e.altKey && e.key === '2') { e.preventDefault(); togglePane('r'); } });
    window.addEventListener('resize', applyPanes);
    applyPanes();
    new MutationObserver(() => { if ($('#modal').hidden) $('#modal').classList.remove('wide'); }).observe($('#modal'), { attributes: true, attributeFilter: ['hidden'] });
    // resizable split
    let drag = null;
    $('#vsplit').addEventListener('pointerdown', e => { drag = { y: e.clientY, h: $('#viz').offsetHeight }; e.target.setPointerCapture(e.pointerId); });
    $('#vsplit').addEventListener('pointermove', e => { if (!drag) return; const h = Math.max(140, drag.h - (e.clientY - drag.y)); $('#viz').style.height = h + 'px'; ED.resize(); });
    $('#vsplit').addEventListener('pointerup', () => { drag = null; });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runEvaluate(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveAll(true); }
      if (e.key === 'Escape') { if (!$('#modal').hidden) { $('#modal').hidden = true; return; } document.body.classList.remove('drawer-open'); if (document.body.classList.contains('fs')) setFS(false); }
    });
    window.addEventListener('resize', () => { document.documentElement.style.setProperty('--act-h', '0px'); ED.resize(); });
    window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (byId.has(id) && (!Q || Q.id !== id)) selectQuestion(id, true); });
    const h = location.hash.slice(1);
    const last = store.get('last', null);
    selectQuestion(byId.has(h) ? h : (last && byId.has(last) && labOf(last) === curLab() ? last : navList()[0]), byId.has(h));
    if (store.get('guide-v', 0) < 4) showGuide();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

