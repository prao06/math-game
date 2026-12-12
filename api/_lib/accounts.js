// Player accounts, set by a grown-up in the PLAYERS environment variable:
//   PLAYERS="maya:tiger7, ravi:moon3"
// Usernames are case-insensitive: letters, digits, - and _ (max 20). Passwords are any text without a comma.
// Sign-in gives a token. It stays valid for 180 days, or until that player's password changes.
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';

const TOKEN_DAYS = 180;
export const NAME_RE = /^[a-z0-9_-]{1,20}$/;

export function players(env = process.env.PLAYERS) {
  const map = new Map();
  for (const entry of String(env || '').split(/[,\n]/)) {
    const i = entry.indexOf(':');
    if (i < 0) continue;
    const name = entry.slice(0, i).trim().toLowerCase();
    const pass = entry.slice(i + 1).trim();
    if (NAME_RE.test(name) && pass) map.set(name, pass);
  }
  return map;
}

export const loginEnabled = () => players().size > 0;

// Hash both sides first so the compare takes the same time whatever the lengths are.
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export function checkPassword(name, pass) {
  const real = players().get(String(name || '').trim().toLowerCase());
  return real !== undefined && same(String(pass ?? ''), real);
}

const b64url = (s) => Buffer.from(s).toString('base64url');
const sign = (secret, name, pass, body) => createHmac('sha256', `${secret}\n${name}\n${pass}`).update(body).digest('base64url');

export function makeToken(name, secret, now = Date.now()) {
  name = name.toLowerCase();
  const body = `${b64url(name)}.${now + TOKEN_DAYS * 864e5}`;
  return `${body}.${sign(secret, name, players().get(name), body)}`;
}

/** Returns the username for a valid token, else null. */
export function verifyToken(token, secret, now = Date.now()) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [n, exp, mac] = parts;
  let name;
  try { name = Buffer.from(n, 'base64url').toString(); } catch { return null; }
  const pass = players().get(name);
  if (pass === undefined || !(Number(exp) > now)) return null;
  return same(mac, sign(secret, name, pass, `${n}.${exp}`)) ? name : null;
}
