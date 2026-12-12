// Where progress is kept.
// On Vercel: an Upstash Redis database (Vercel → Storage → Upstash for Redis), reached over its REST API.
//   It sets KV_REST_API_URL and KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL / _TOKEN).
// Locally: a folder of JSON files, when MQ_FILE_STORE is set (server.mjs sets it).
// Each player has a revision number. A save must name the revision it started from,
// so an old copy on a second device can't overwrite newer progress.
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';

const MAX_FAILS = 10;      // wrong passwords before a pause
const FAIL_WINDOW = 900;   // seconds

// Save only if the stored revision is still the one the client started from.
const CAS = `local rev = tonumber(redis.call('GET', KEYS[1]) or '0')
if rev ~= tonumber(ARGV[1]) then return {0, rev} end
redis.call('SET', KEYS[2], ARGV[2])
return {1, redis.call('INCR', KEYS[1])}`;

function upstash(url, token) {
  const cmd = async (...args) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(args) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw new Error(`store: ${d.error || r.status}`);
    return d.result;
  };
  return {
    secret: token,
    async get(user) {
      const [rev, data] = await Promise.all([cmd('GET', `mq:rev:${user}`), cmd('GET', `mq:data:${user}`)]);
      return { rev: Number(rev || 0), data: data ? JSON.parse(data) : null };
    },
    async put(user, expected, data) {
      const [ok, rev] = await cmd('EVAL', CAS, '2', `mq:rev:${user}`, `mq:data:${user}`, String(expected), JSON.stringify(data));
      return { ok: ok === 1, rev: Number(rev) };
    },
    async fails(user) { return Number((await cmd('GET', `mq:fail:${user}`)) || 0); },
    async addFail(user) { const n = await cmd('INCR', `mq:fail:${user}`); if (n === 1) await cmd('EXPIRE', `mq:fail:${user}`, String(FAIL_WINDOW)); },
    async clearFails(user) { await cmd('DEL', `mq:fail:${user}`); },
  };
}

function files(dir) {
  const path = (user) => join(dir, `${user}.json`);
  const read = async (user) => { try { return JSON.parse(await readFile(path(user), 'utf8')); } catch { return { rev: 0, data: null }; } };
  const fails = new Map(); // memory only: fine for local use
  let queue = Promise.resolve(); // one write at a time, so the revision check holds
  return {
    secret: 'local-dev-only',
    get: read,
    put(user, expected, data) {
      const job = queue.then(async () => {
        const cur = await read(user);
        if (cur.rev !== expected) return { ok: false, rev: cur.rev };
        await mkdir(dir, { recursive: true });
        await writeFile(path(user) + '.tmp', JSON.stringify({ rev: cur.rev + 1, data }));
        await rename(path(user) + '.tmp', path(user));
        return { ok: true, rev: cur.rev + 1 };
      });
      queue = job.catch(() => {});
      return job;
    },
    async fails(user) { const f = fails.get(user); return f && f.until > Date.now() ? f.n : 0; },
    async addFail(user) { const f = fails.get(user); fails.set(user, f && f.until > Date.now() ? { ...f, n: f.n + 1 } : { n: 1, until: Date.now() + FAIL_WINDOW * 1000 }); },
    async clearFails(user) { fails.delete(user); },
  };
}

const fileStores = new Map();
export function getStore(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return upstash(url.replace(/\/$/, ''), token);
  // One store per folder, so its write queue covers every request.
  if (env.MQ_FILE_STORE) return fileStores.get(env.MQ_FILE_STORE) ?? fileStores.set(env.MQ_FILE_STORE, files(env.MQ_FILE_STORE)).get(env.MQ_FILE_STORE);
  return null;
}

export { MAX_FAILS };
