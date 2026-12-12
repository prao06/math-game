// Player sign-in and progress sync (server: api/progress.js).
// Progress is always saved on this device first, then sent to the server shortly after.
// If the network is down it stays marked "not saved yet" and is sent on the next chance.
const KEY = 'mathquest.account';
let acct = null; // { user, token, rev, dirty }
try { acct = JSON.parse(localStorage.getItem(KEY)); } catch {}
const keep = () => (acct ? localStorage.setItem(KEY, JSON.stringify(acct)) : localStorage.removeItem(KEY));

export const current = () => acct;
export const token = () => acct?.token || null;

// ---- status, for the little cloud in the header ----
let status = acct?.dirty ? 'pending' : 'saved'; // saved | pending | saving | offline | expired
const listeners = new Set();
export const onStatus = (fn) => { listeners.add(fn); fn(status); };
const setStatus = (s) => { status = s; listeners.forEach((fn) => fn(s)); };
export const getStatus = () => status;

let conflictFn = () => {};
/** Called with the server's progress when another device saved newer progress. */
export const onConflict = (fn) => { conflictFn = fn; };

let enabledP = null;
export function enabled() {
  enabledP ??= fetch('api/progress').then((r) => r.json()).then((d) => !!d.enabled).catch(() => false);
  return enabledP;
}

async function api(method, body, keepalive = false) {
  const res = await fetch('api/progress', {
    method, keepalive,
    headers: { 'Content-Type': 'application/json', ...(acct?.token ? { 'x-mq-token': acct.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

export async function login(user, password) {
  const r = await api('POST', { action: 'login', user, password });
  if (r.status !== 200) throw new Error(r.data.error || 'Could not log in. Try again.');
  acct = { user: r.data.user, token: r.data.token, rev: r.data.rev, dirty: false };
  keep(); setStatus('saved');
  return { user: acct.user, progress: r.data.progress };
}

export function logout() { clearTimeout(timer); latest = null; acct = null; keep(); setStatus('saved'); }

// ---- sync ----
let latest = null, timer = null, inflight = false;

/** Note that progress changed; it is sent after a short pause so a burst of answers is one request. */
export function queue(state) {
  if (!acct) return;
  latest = state; acct.dirty = true; keep();
  if (status !== 'expired') setStatus('pending');
  clearTimeout(timer); timer = setTimeout(flush, 1200);
}

export async function flush({ keepalive = false } = {}) {
  if (!acct || !acct.dirty || !latest || inflight || status === 'expired') return;
  const sent = JSON.stringify(latest);
  if (keepalive && sent.length > 60000) return; // browsers cap keepalive requests at 64 KB; it will go next visit
  inflight = true; setStatus('saving');
  try {
    const r = await api('PUT', { rev: acct.rev, progress: JSON.parse(sent) }, keepalive);
    if (r.status === 200) {
      acct.rev = r.data.rev;
      if (JSON.stringify(latest) === sent) acct.dirty = false;
      keep(); setStatus(acct.dirty ? 'pending' : 'saved');
    } else if (r.status === 409) {
      // Another device saved first. Its copy wins; at most the answers since this device last synced are lost.
      acct.rev = r.data.rev;
      if (r.data.progress) { acct.dirty = false; keep(); setStatus('saved'); conflictFn(r.data.progress); }
      else { keep(); setStatus('pending'); }
    } else if (r.status === 401) setStatus('expired');
    else setStatus('offline');
  } catch { setStatus('offline'); }
  finally { inflight = false; }
  if (acct?.dirty && status === 'pending') { clearTimeout(timer); timer = setTimeout(flush, 1200); }
}

/** On start-up: fetch the server copy. Returns newer progress to use, or null to keep what this device has. */
export async function refresh(local) {
  if (!acct) return null;
  try {
    const r = await api('GET');
    if (r.status === 401) { setStatus('expired'); return null; }
    if (r.status !== 200) { setStatus(acct.dirty ? 'offline' : 'saved'); return null; }
    if (r.data.rev > acct.rev && r.data.progress) {
      acct.rev = r.data.rev; acct.dirty = false; keep(); setStatus('saved');
      return r.data.progress;
    }
    if (acct.dirty || r.data.rev < acct.rev || !r.data.progress) { acct.rev = Math.min(acct.rev, r.data.rev); acct.dirty = true; keep(); queue(local); }
    else setStatus('saved');
  } catch { setStatus(acct.dirty ? 'offline' : 'saved'); }
  return null;
}

addEventListener('online', () => { if (acct?.dirty) flush(); });
addEventListener('pagehide', () => flush({ keepalive: true }));
