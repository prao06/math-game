// Client for the optional AI tutor (api/tutor.js). Every feature degrades gracefully when it's absent.
import { token } from './account.js';

let probe = null; // the server's answer: { ok, needsLogin }

async function call(body, passcode) {
  const res = await fetch('api/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(passcode ? { 'x-tutor-passcode': passcode } : {}), ...(token() ? { 'x-mq-token': token() } : {}) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Tutor error ${res.status}`);
  return data;
}

async function check() {
  probe ??= fetch('api/tutor', { method: 'GET' }).then((r) => r.json()).catch(() => ({}));
  return probe;
}
/** Can this player use the tutor right now? (When logins are on, only signed-in players can.) */
export async function available() {
  const d = await check();
  return !!d.ok && (!d.needsLogin || !!token());
}
/** True when the tutor is set up but this player must log in to use it. */
export async function needsLogin() {
  const d = await check();
  return !!d.ok && !!d.needsLogin && !token();
}

const plain = (h) => h.replace(/<sup>(\d+)<\/sup>/g, '^$1').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export async function explain(q, given, passcode) {
  const d = await call({ mode: 'explain', question: plain(q.prompt), answer: q.answer, given: String(given ?? ''), steps: q.steps.map(plain), topic: q.topicId, level: q.level }, passcode);
  return d.text;
}

export async function ask(message, history, passcode) {
  const d = await call({ mode: 'ask', message, history: history.slice(-6) }, passcode);
  return d.text;
}

/**
 * Turn a bare arithmetic question into a short story problem.
 * The numbers and answer never change: we verify every number from the original appears in the story
 * and the answer does not, otherwise we discard it.
 */
export async function story(q, name, passcode) {
  const expr = plain(q.prompt);
  const d = await call({ mode: 'story', expression: expr, name }, passcode);
  const s = String(d.text || '').trim();
  const nums = (txt) => (txt.replace(/(\d),(\d)/g, '$1$2').match(/\d+(\.\d+)?/g) || []);
  const need = nums(expr);
  const have = nums(s);
  const ans = q.answer.replace(/,/g, '');
  // Every original number must appear, and no new numbers may be introduced (they could change the maths).
  const ok = s.length > 20 && s.length < 500 && need.every((n) => have.includes(n)) && have.every((n) => need.includes(n)) && (!have.includes(ans) || need.includes(ans));
  return ok ? s : null;
}
