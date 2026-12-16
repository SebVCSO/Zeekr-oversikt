/* Kobler siden til Supabase og viser innlogging med hovedpassord.
   Gir siden samme grensesnitt som den hadde i Claude (claude.use('db' | 'user' | 'downloads')). */
(() => {
  const SENDERS = ['Emirhan', 'Magnus', 'Serhat', 'Sebastian'];
  const cfg = window.ZEEKR_CONFIG || {};
  const $ = s => document.getElementById(s);
  let memMe = '';
  const getMe = () => { let n; try { n = localStorage.getItem('zeekr-me') || memMe; } catch { n = memMe; } return SENDERS.includes(n) ? n : ''; };
  const setMe = n => { memMe = n; try { localStorage.setItem('zeekr-me', n); } catch {} };

  let sb = null, readyResolve;
  const ready = new Promise(r => (readyResolve = r));

  /* ---------- database adapter (Firestore-lignende) ---------- */
  const err = (e, fallback) => {
    const m = String(e?.message || e || '');
    if (e?.code === 'PGRST301' || /JWT|jwt|not authenticated|401/.test(m)) return { code: 'auth', message: m };
    if (e?.code === '42501' || /row-level security|permission denied/i.test(m)) return { code: 'auth', message: m };
    if (/not_found/.test(m)) return { code: 'not_found', message: m };
    return { code: fallback || 'unavailable', message: m };
  };
  const cache = {}, subs = {}, channels = {};
  const tableOf = path => path.split('/')[0];
  const snap = t => {
    const docs = [...(cache[t] || new Map())].map(([id, v]) => ({ id, data: () => JSON.parse(JSON.stringify(v)) }));
    return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false } };
  };
  const emit = t => (subs[t] || []).forEach(s => { try { s.next(snap(t)); } catch (e) { console.error(e); } });

  async function loadAll(t) {
    const all = new Map();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from(t).select('id,data').order('id').range(from, from + 999);
      if (error) throw err(error);
      data.forEach(r => all.set(r.id, r.data));
      if (data.length < 1000) break;
    }
    cache[t] = all;
    emit(t);
  }
  let reloadTimer = {};
  function reload(t) {
    clearTimeout(reloadTimer[t]);
    reloadTimer[t] = setTimeout(() => loadAll(t).catch(e => (subs[t] || []).forEach(s => s.error && s.error(e))), 300);
  }
  function listen(t) {
    if (channels[t]) return;
    channels[t] = sb.channel('rt-' + t)
      .on('postgres_changes', { event: '*', schema: 'public', table: t }, p => {
        const m = cache[t] || (cache[t] = new Map());
        if (p.eventType === 'DELETE') m.delete(p.old?.id);
        else if (p.new?.id) m.set(p.new.id, p.new.data);
        emit(t);
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') reload(t);               // hent alt på nytt etter (gjen)tilkobling
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setTimeout(() => { sb.removeChannel(channels[t]); channels[t] = null; listen(t); }, 3000);
      });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && sb) Object.keys(subs).forEach(reload); });

  const randomId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, '');
  const docRef = path => {
    const [t, id] = path.split('/');
    return {
      id, path,
      async get() { const v = cache[t]?.get(id); return { id, exists: v !== undefined, data: () => v }; },
      async set(d) {
        const { error } = await sb.from(t).upsert({ id, data: d });
        if (error) throw err(error);
        (cache[t] || (cache[t] = new Map())).set(id, JSON.parse(JSON.stringify(d))); emit(t);
      },
      async update(patch) {
        const { data, error } = await sb.rpc('merge_doc', { tbl: t, doc_id: id, patch });
        if (error) throw err(error);
        if (data) { (cache[t] || (cache[t] = new Map())).set(id, data); emit(t); }
      },
      async delete() {
        const { error } = await sb.from(t).delete().eq('id', id);
        if (error) throw err(error);
        cache[t]?.delete(id); emit(t);
      }
    };
  };
  const db = {
    doc: docRef,
    collection: t => ({
      path: t,
      doc: id => docRef(t + '/' + (id || randomId())),
      onSnapshot(next, error) {
        const s = { next, error };
        (subs[t] || (subs[t] = [])).push(s);
        if (cache[t]) next(snap(t));
        listen(t);
        return () => { subs[t] = (subs[t] || []).filter(x => x !== s); };
      }
    })
  };

  /* ---------- user + downloads ---------- */
  const user = {
    id: async () => getMe(),
    can: async () => true,
    profiles: async ids => Object.fromEntries(ids.map(i => [i, { id: i, name: SENDERS.includes(i) ? i : 'Ukjent' }]))
  };
  const downloads = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
  };
  window.claude = { use: async n => { await ready; return n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? downloads : null; } };

  /* ---------- innlogging ---------- */
  function showGate(text) {
    const g = $('gate'); g.hidden = false;
    $('gWho').innerHTML = SENDERS.map(n => '<button type="button" data-n="' + n + '" aria-pressed="' + (getMe() === n) + '">' + n + '</button>').join('');
    if (text) $('gMsg').textContent = text;
    (getMe() ? $('gPw') : $('gWho').querySelector('button')).focus();
  }
  function start() {
    $('gate').hidden = true;
    $('logout').hidden = false;
    readyResolve();
  }
  async function boot() {
    if (!cfg.supabaseUrl || !cfg.supabaseKey || !window.supabase) {
      showGate(!window.supabase ? 'Får ikke lastet Supabase – sjekk nettet og last siden på nytt.' : 'Siden er ikke koblet til databasen ennå (config.js mangler verdier).');
      $('gForm').querySelector('button[type=submit]').disabled = true;
      return;
    }
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
    const { data } = await sb.auth.getSession();
    if (data.session && getMe()) start(); else showGate();
    sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') location.reload(); });
  }
  document.addEventListener('DOMContentLoaded', () => {
    $('gWho').addEventListener('click', e => {
      const b = e.target.closest('[data-n]'); if (!b) return;
      setMe(b.dataset.n);
      $('gWho').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      $('gPw').focus();
    });
    $('gForm').addEventListener('submit', async e => {
      e.preventDefault();
      if (!getMe()) { $('gMsg').textContent = 'Velg hvem du er.'; return; }
      const pw = $('gPw').value; if (!pw) { $('gMsg').textContent = 'Skriv inn passordet.'; return; }
      const btn = $('gForm').querySelector('button[type=submit]'); btn.disabled = true; $('gMsg').textContent = 'Logger inn …';
      const { data: s } = await sb.auth.getSession();
      if (s.session) { start(); return; }
      const { error } = await sb.auth.signInWithPassword({ email: cfg.teamEmail, password: pw });
      btn.disabled = false;
      if (error) { $('gMsg').textContent = /invalid/i.test(error.message) ? 'Feil passord.' : 'Kunne ikke logge inn – prøv igjen.'; $('gPw').select(); return; }
      $('gPw').value = ''; start();
    });
    $('logout').addEventListener('click', async () => { try { await sb.auth.signOut(); } finally { location.reload(); } });
    boot();
  });
})();
