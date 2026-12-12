// Checks player logins and saved progress (api/progress.js, api/_lib/*).
// Runs the API against the local file store, and against a real Redis through a small
// Upstash-style REST shim when redis-server is installed (otherwise that part is skipped).
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import net from 'node:net';
import http from 'node:http';
import { players, checkPassword, makeToken, verifyToken } from '../api/_lib/accounts.js';
import progress from '../api/progress.js';
import tutor from '../api/tutor.js';

let n = 0;
const check = async (name, fn) => {
  try { await fn(); n++; } catch (e) { console.error(`FAILED: ${name}`); throw e; }
};

// ---------- accounts and tokens ----------
process.env.PLAYERS = ' Maya:tiger7 ,ravi:moon:3\nbad name:x, empty:, nocolon ';
await check('parses PLAYERS', () => {
  const p = players();
  assert.deepEqual([...p.entries()], [['maya', 'tiger7'], ['ravi', 'moon:3']]);
});
await check('password check', () => {
  assert.ok(checkPassword('MAYA', 'tiger7'));
  assert.ok(checkPassword('ravi', 'moon:3'));
  assert.ok(!checkPassword('maya', 'tiger'));
  assert.ok(!checkPassword('maya', 'tiger77'));
  assert.ok(!checkPassword('nobody', 'tiger7'));
  assert.ok(!checkPassword('maya', undefined));
});
await check('token round trip', () => {
  const t = makeToken('maya', 's3cret');
  assert.equal(verifyToken(t, 's3cret'), 'maya');
  assert.equal(verifyToken(t, 'other-secret'), null);
  assert.equal(verifyToken(t.slice(0, -2) + 'xx', 's3cret'), null);
  assert.equal(verifyToken('a.b', 's3cret'), null);
  assert.equal(verifyToken(undefined, 's3cret'), null);
  // A token for maya can't be relabelled as ravi.
  const [, exp, mac] = t.split('.');
  assert.equal(verifyToken(`${Buffer.from('ravi').toString('base64url')}.${exp}.${mac}`, 's3cret'), null);
});
await check('token expires', () => {
  const t = makeToken('maya', 's', Date.now() - 181 * 864e5);
  assert.equal(verifyToken(t, 's'), null);
});
await check('changing the password logs old tokens out', () => {
  const t = makeToken('maya', 's');
  process.env.PLAYERS = 'maya:newpass,ravi:moon:3';
  assert.equal(verifyToken(t, 's'), null);
  process.env.PLAYERS = 'maya:tiger7,ravi:moon:3';
  assert.equal(verifyToken(t, 's'), 'maya');
});
await check('removing a player logs them out', () => {
  const t = makeToken('ravi', 's');
  process.env.PLAYERS = 'maya:tiger7';
  assert.equal(verifyToken(t, 's'), null);
});

// ---------- the API ----------
async function call(fn, method, { body, token, headers = {} } = {}) {
  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(s) { this.body = s; } };
  await fn({ method, headers: { ...headers, ...(token ? { 'x-mq-token': token } : {}) }, body }, res);
  return { status: res.statusCode, data: JSON.parse(res.body || '{}'), headers: res.headers };
}

async function apiSuite(label) {
  process.env.PLAYERS = 'maya:tiger7, ravi:moon3';
  const t = (name, fn) => check(`${label}: ${name}`, fn);
  let tok, rev;

  await t('reports enabled', async () => assert.deepEqual((await call(progress, 'GET')).data, { enabled: true }));
  await t('wrong password', async () => {
    const r = await call(progress, 'POST', { body: { action: 'login', user: 'maya', password: 'nope' } });
    assert.equal(r.status, 401); assert.ok(!r.data.token);
  });
  await t('unknown player', async () => assert.equal((await call(progress, 'POST', { body: { action: 'login', user: 'zed', password: 'tiger7' } })).status, 401));
  await t('login, any case, first time', async () => {
    const r = await call(progress, 'POST', { body: { action: 'login', user: ' Maya ', password: 'tiger7' } });
    assert.equal(r.status, 200); assert.equal(r.data.user, 'maya'); assert.equal(r.data.rev, 0); assert.equal(r.data.progress, null);
    assert.equal(r.headers['cache-control'], 'no-store');
    tok = r.data.token; rev = r.data.rev;
  });
  await t('no token → 401', async () => assert.equal((await call(progress, 'PUT', { body: { rev: 0, progress: {} } })).status, 401));
  await t('bad token → 401', async () => assert.equal((await call(progress, 'GET', { token: tok + 'x' })).status, 401));
  await t('save', async () => {
    const r = await call(progress, 'PUT', { token: tok, body: { rev, progress: { xp: 10, name: 'Maya' } } });
    assert.equal(r.status, 200); assert.equal(r.data.rev, 1); rev = r.data.rev;
  });
  await t('load', async () => {
    const r = await call(progress, 'GET', { token: tok });
    assert.deepEqual(r.data, { user: 'maya', rev: 1, progress: { xp: 10, name: 'Maya' } });
  });
  await t('body may arrive as a string', async () => {
    const r = await call(progress, 'PUT', { token: tok, body: JSON.stringify({ rev, progress: { xp: 20, name: 'Maya' } }) });
    assert.equal(r.status, 200); rev = r.data.rev;
  });
  await t('stale save is refused with the newer copy', async () => {
    const r = await call(progress, 'PUT', { token: tok, body: { rev: 1, progress: { xp: 999 } } });
    assert.equal(r.status, 409); assert.equal(r.data.rev, 2); assert.deepEqual(r.data.progress, { xp: 20, name: 'Maya' });
  });
  await t('two devices racing: exactly one wins', async () => {
    const results = await Promise.all([1, 2, 3, 4, 5].map((i) => call(progress, 'PUT', { token: tok, body: { rev, progress: { xp: 100 + i } } })));
    assert.equal(results.filter((r) => r.status === 200).length, 1);
    assert.equal(results.filter((r) => r.status === 409).length, 4);
    rev = results.find((r) => r.status === 200).data.rev;
    assert.equal(rev, 3);
  });
  await t('players are kept apart', async () => {
    const r = await call(progress, 'POST', { body: { action: 'login', user: 'ravi', password: 'moon3' } });
    assert.equal(r.data.progress, null);
    assert.equal((await call(progress, 'GET', { token: r.data.token })).data.user, 'ravi');
  });
  await t('login returns saved progress', async () => {
    const r = await call(progress, 'POST', { body: { action: 'login', user: 'maya', password: 'tiger7' } });
    assert.equal(r.data.rev, 3); assert.ok(r.data.progress.xp > 100);
  });
  await t('rejects bad saves', async () => {
    for (const body of [{ rev, progress: null }, { rev, progress: [1] }, { rev: -1, progress: {} }, { rev: 1.5, progress: {} }, { progress: {} }]) {
      assert.equal((await call(progress, 'PUT', { token: tok, body })).status, 400, JSON.stringify(body));
    }
    assert.equal((await call(progress, 'PUT', { token: tok, body: { rev, progress: { big: 'x'.repeat(300_001) } } })).status, 413);
    assert.equal((await call(progress, 'DELETE', { token: tok })).status, 405);
  });
  await t('pauses after 10 wrong passwords, even for the right one', async () => {
    for (let i = 0; i < 10; i++) assert.equal((await call(progress, 'POST', { body: { action: 'login', user: 'ravi', password: 'x' } })).status, 401);
    assert.equal((await call(progress, 'POST', { body: { action: 'login', user: 'ravi', password: 'moon3' } })).status, 429);
    // Other players are not affected.
    assert.equal((await call(progress, 'POST', { body: { action: 'login', user: 'maya', password: 'tiger7' } })).status, 200);
  });
  await t('tutor: needs a login when logins are on', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-not-real';
    assert.deepEqual((await call(tutor, 'GET')).data, { ok: true, needsLogin: true });
    assert.equal((await call(tutor, 'POST', { body: { mode: 'ask', message: 'hi' } })).status, 401);
    assert.equal((await call(tutor, 'POST', { token: tok + 'x', body: { mode: 'ask', message: 'hi' } })).status, 401);
    // With a valid token it gets past the check (and then fails on the bad request, never calling the API).
    assert.equal((await call(tutor, 'POST', { token: tok, body: { mode: 'nope' } })).status, 400);
    process.env.TUTOR_PASSCODE = 'owl';
    assert.equal((await call(tutor, 'POST', { headers: { 'x-tutor-passcode': 'owl' }, body: { mode: 'nope' } })).status, 400);
    delete process.env.TUTOR_PASSCODE; delete process.env.ANTHROPIC_API_KEY;
  });
}

// File store
const dir = await mkdtemp(join(tmpdir(), 'mq-'));
process.env.MQ_FILE_STORE = dir;
await apiSuite('file store');
await check('disabled without PLAYERS', async () => {
  delete process.env.PLAYERS;
  assert.deepEqual((await call(progress, 'GET')).data, { enabled: false });
  assert.equal((await call(progress, 'POST', { body: { action: 'login', user: 'maya', password: 'tiger7' } })).status, 503);
  process.env.ANTHROPIC_API_KEY = 'test-not-real';
  assert.deepEqual((await call(tutor, 'GET')).data, { ok: true, needsLogin: false });
  delete process.env.ANTHROPIC_API_KEY;
});
await check('disabled without a store', async () => {
  process.env.PLAYERS = 'maya:tiger7';
  delete process.env.MQ_FILE_STORE;
  assert.deepEqual((await call(progress, 'GET')).data, { enabled: false });
});
await rm(dir, { recursive: true });

// Real Redis behind an Upstash-style REST endpoint
let hasRedis = true;
try { execFileSync('redis-server', ['--version']); } catch { hasRedis = false; }
if (hasRedis) {
  const port = 6390 + Math.floor(Math.random() * 100);
  const redis = spawn('redis-server', ['--port', String(port), '--save', '', '--appendonly', 'no'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 400));
  const shim = await upstashShim(port, 'test-token');
  try {
    process.env.KV_REST_API_URL = `http://127.0.0.1:${shim.address().port}/`;
    process.env.KV_REST_API_TOKEN = 'test-token';
    await apiSuite('redis');
    await check('redis: wrong store token is reported, not crashed', async () => {
      process.env.KV_REST_API_TOKEN = 'wrong';
      assert.equal((await call(progress, 'POST', { body: { action: 'login', user: 'maya', password: 'tiger7' } })).status, 502);
    });
  } finally { shim.close(); redis.kill(); }
} else console.log('(redis-server not installed: Redis checks skipped)');

console.log(`progress: ${n} checks passed`);

// Minimal Upstash REST stand-in: POST a JSON array command, get {result} or {error}.
function upstashShim(redisPort, token) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      let body = ''; for await (const c of req) body += c;
      if (req.headers.authorization !== `Bearer ${token}`) return res.writeHead(401).end(JSON.stringify({ error: 'Unauthorized' }));
      try { res.end(JSON.stringify({ result: await resp(redisPort, JSON.parse(body)) })); }
      catch (e) { res.writeHead(400).end(JSON.stringify({ error: e.message })); }
    }).listen(0, () => resolve(server));
  });
}
function resp(port, args) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(port, '127.0.0.1');
    let buf = Buffer.alloc(0);
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      const r = parse(buf, 0);
      if (r) { sock.end(); r.value instanceof Error ? reject(r.value) : resolve(r.value); }
    });
    sock.on('error', reject);
    sock.write(`*${args.length}\r\n` + args.map((a) => { const b = Buffer.from(String(a)); return `$${b.length}\r\n${b}\r\n`; }).join(''));
  });
}
function parse(buf, i) {
  const end = buf.indexOf('\r\n', i); if (end < 0) return null;
  const line = buf.toString('utf8', i + 1, end), next = end + 2;
  switch (String.fromCharCode(buf[i])) {
    case '+': return { value: line, next };
    case '-': return { value: new Error(line), next };
    case ':': return { value: Number(line), next };
    case '$': { const len = Number(line); if (len < 0) return { value: null, next }; if (buf.length < next + len + 2) return null; return { value: buf.toString('utf8', next, next + len), next: next + len + 2 }; }
    case '*': { const len = Number(line); if (len < 0) return { value: null, next }; const out = []; let j = next; for (let k = 0; k < len; k++) { const r = parse(buf, j); if (!r) return null; out.push(r.value); j = r.next; } return { value: out, next: j }; }
  }
  return null;
}
