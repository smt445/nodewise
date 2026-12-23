// Optional cloud sync of progress, signed in with GitHub through Supabase.
// Off when SUPABASE_URL is empty. The site works fully without it: everything still lives in
// localStorage, and sync only copies the 'nodewise:' keys to one row per user.
//
// Safety: SUPABASE_KEY must be the public anon / publishable key. Row Level Security in the
// database (supabase/schema.sql) is what keeps one user out of another user's row.
// Never put a service_role / secret key here; test/sync.test.js fails if you do.
(function (root) {
  'use strict';
  const SUPABASE_URL = '';   // e.g. 'https://abcdefghijklmnop.supabase.co'
  const SUPABASE_KEY = '';   // the anon / publishable key, never the secret one

  const PREFIX = 'nodewise:';
  const SKIP = new Set(['nodewise:exam', 'nodewise:examStart']);   // per-session, not progress
  const META = 'nodewise-sync';                                       // outside the prefix on purpose
  const MAX_CHARS = 1900000;                                          // the table refuses ~2 MB

  // ---------- pure part (tested in Node) ----------
  function snapshot(storage) {
    const out = {};
    const keys = [];
    for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k && k.startsWith(PREFIX) && !SKIP.has(k)) keys.push(k); }
    keys.sort().forEach(k => { out[k] = storage.getItem(k); });
    return out;
  }
  // a short, stable fingerprint; equal snapshots give equal fingerprints
  function fingerprint(snap) {
    const s = JSON.stringify(snap);
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return s.length + ':' + h.toString(16);
  }
  const isEmpty = snap => Object.keys(snap).length === 0;
  // What to do, given this browser's progress, what we remember about the last sync, and the cloud row.
  //   'none'  nothing to do        'push'  cloud := this browser     'pull'  this browser := cloud
  //   'ask'   both changed since the last sync; the person picks
  function decide(local, meta, row, userId) {
    const lf = fingerprint(local);
    if (!row) return isEmpty(local) ? 'none' : 'push';
    const cf = fingerprint(row.data || {});
    if (lf === cf) return 'none';
    const known = meta && meta.user === userId;
    if (!known) return isEmpty(local) ? 'pull' : isEmpty(row.data || {}) ? 'push' : 'ask';
    const localChanged = lf !== meta.base;
    const cloudChanged = row.updated_at !== meta.at;
    if (localChanged && cloudChanged) return 'ask';
    if (cloudChanged) return 'pull';
    if (localChanged) return 'push';
    return 'none';
  }
  function apply(storage, data) {
    const old = [];
    for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k && k.startsWith(PREFIX) && !SKIP.has(k)) old.push(k); }
    old.forEach(k => storage.removeItem(k));
    for (const [k, v] of Object.entries(data || {})) if (typeof k === 'string' && k.startsWith(PREFIX) && !SKIP.has(k) && typeof v === 'string') storage.setItem(k, v);
  }
  const core = { SUPABASE_URL, SUPABASE_KEY, PREFIX, SKIP, META, MAX_CHARS, snapshot, fingerprint, decide, apply };
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

  // ---------- browser part ----------
  if (!SUPABASE_URL || !SUPABASE_KEY || !root.supabase || !root.document) return;
  const el = document.getElementById('sync');
  if (!el) return;
  let ls; try { ls = root.localStorage; ls.getItem(META); } catch (e) { return; }   // storage blocked: stay local-only
  const client = root.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: 'pkce', storageKey: 'nodewise-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  const readMeta = () => { try { return JSON.parse(ls.getItem(META)) || null; } catch (e) { return null; } };
  const writeMeta = m => { try { ls.setItem(META, JSON.stringify(m)); } catch (e) { } };
  let user = null, busy = false, pauseUntil = 0;   // after a failure, wait before trying again

  function render(state) {
    el.textContent = '';
    el.removeAttribute('title');   // the static text says nothing is sent, which is no longer true here
    if (!user) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'navbtn'; b.textContent = 'Sign in to sync';
      b.title = 'Optional. Sign in with GitHub to keep your progress in the cloud and continue on another device. ' +
        'Stored: your GitHub username and email (for sign-in) and your saved progress. Without signing in, everything stays in this browser.';
      b.onclick = () => client.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: location.origin + location.pathname } });
      el.append(b);
      return;
    }
    const name = (user.user_metadata && (user.user_metadata.user_name || user.user_metadata.preferred_username)) || 'GitHub';
    const s = document.createElement('span');
    s.textContent = state === 'error' ? 'Sync failed, saved in this browser' : state === 'big' ? 'Too large to sync, saved in this browser' : state === 'busy' ? 'Syncing…' : 'Synced · ' + name;
    const out = document.createElement('button');
    out.type = 'button'; out.className = 'lnk'; out.textContent = 'Sign out';
    out.title = 'Sign out on this device. Your progress stays in this browser and in the cloud.';
    out.onclick = async () => { await client.auth.signOut({ scope: 'local' }); user = null; render(); };
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'lnk'; del.textContent = 'Delete cloud copy';
    del.title = 'Delete your progress from the cloud and sign out. This browser keeps its copy.';
    del.onclick = async () => {
      if (!confirm('Delete your progress from the cloud? This browser keeps its own copy.')) return;
      const { error } = await client.from('progress').delete().eq('user_id', user.id);
      if (error) { render('error'); return; }
      try { ls.removeItem(META); } catch (e) { }
      await client.auth.signOut(); user = null; render();
    };
    el.append(s, ' ', out, ' ', del);
  }

  async function push(local) {
    const text = JSON.stringify(local);
    if (text.length > MAX_CHARS) { render('big'); return; }
    const { data, error } = await client.from('progress')
      .upsert({ user_id: user.id, data: local, updated_at: new Date().toISOString() })
      .select('updated_at').single();
    if (error) throw error;
    writeMeta({ user: user.id, base: fingerprint(local), at: data.updated_at });
  }
  async function sync() {
    if (!user || busy || Date.now() < pauseUntil) return;
    busy = true; render('busy');
    try {
      const { data: row, error } = await client.from('progress').select('data, updated_at').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      const local = snapshot(ls);
      let act = decide(local, readMeta(), row, user.id);
      if (act === 'ask') act = confirm('This browser and your cloud copy both have progress that the other does not.\n\n' +
        'OK: use the cloud copy (replaces the progress in this browser).\nCancel: keep this browser\'s progress (replaces the cloud copy).') ? 'pull' : 'push';
      if (act === 'push') await push(local);
      else if (act === 'pull') {
        apply(ls, row.data);
        writeMeta({ user: user.id, base: fingerprint(snapshot(ls)), at: row.updated_at });
        busy = false; location.reload(); return;
      } else if (row) writeMeta({ user: user.id, base: fingerprint(local), at: row.updated_at });
      pauseUntil = 0;
      render();
    } catch (e) {
      console.warn('sync:', e && e.message);
      pauseUntil = Date.now() + 120000;
      render('error');
    }
    busy = false;
  }

  client.auth.onAuthStateChange((event, session) => {
    const was = user && user.id;
    user = session ? session.user : null;
    render();
    if (user && user.id !== was) setTimeout(sync, 0);
    if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
  });
  // push changes every 20 s and when the tab is hidden; reconcile when it comes back
  setInterval(() => { if (user && (readMeta() || {}).base !== fingerprint(snapshot(ls))) sync(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (user) sync(); });
  render();
})(typeof window !== 'undefined' ? window : globalThis);
