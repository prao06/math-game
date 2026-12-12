// Player sign-in and saved progress.
//   GET                       → { enabled }               is sign-in switched on?
//   POST {action:'login', user, password} → { token, user, rev, progress }
//   GET  with x-mq-token      → { user, rev, progress }
//   PUT  with x-mq-token, {rev, progress} → { rev }, or 409 { rev, progress } if another device saved first
// The token travels in x-mq-token, not Authorization, because the optional site password uses Authorization.
import { players, loginEnabled, checkPassword, makeToken, verifyToken } from './_lib/accounts.js';
import { getStore, MAX_FAILS } from './_lib/store.js';

const MAX_BYTES = 300_000;

export default async function handler(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); };
  const store = getStore();
  const enabled = loginEnabled() && !!store;
  const token = req.headers['x-mq-token'];

  if (req.method === 'GET' && !token) return send(200, { enabled });
  if (!enabled) return send(503, { error: 'Saving progress is not set up on this site' });

  let b;
  try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch { return send(400, { error: 'Bad request' }); }

  try {
    if (req.method === 'POST' && b.action === 'login') {
      const user = String(b.user || '').trim().toLowerCase().slice(0, 40);
      if (await store.fails(user) >= MAX_FAILS) return send(429, { error: 'Too many tries. Wait 15 minutes, then try again.' });
      if (!checkPassword(user, b.password)) {
        if (players().has(user)) await store.addFail(user);
        return send(401, { error: 'That name or password is not right' });
      }
      await store.clearFails(user);
      const { rev, data } = await store.get(user);
      return send(200, { token: makeToken(user, store.secret), user, rev, progress: data });
    }

    const user = verifyToken(token, store.secret);
    if (!user) return send(401, { error: 'Please log in again' });

    if (req.method === 'GET') {
      const { rev, data } = await store.get(user);
      return send(200, { user, rev, progress: data });
    }
    if (req.method === 'PUT') {
      const p = b.progress;
      if (!p || typeof p !== 'object' || Array.isArray(p) || !Number.isInteger(b.rev) || b.rev < 0) return send(400, { error: 'Bad request' });
      if (JSON.stringify(p).length > MAX_BYTES) return send(413, { error: 'Progress is too big to save' });
      const r = await store.put(user, b.rev, p);
      if (r.ok) return send(200, { rev: r.rev });
      const cur = await store.get(user);
      return send(409, { rev: cur.rev, progress: cur.data });
    }
    return send(405, { error: 'Method not allowed' });
  } catch {
    return send(502, { error: 'Could not reach the progress store' });
  }
}
