// AI tutor endpoint. Runs as a Vercel serverless function, or locally via server.mjs.
// The API key stays on the server; the browser never sees it.
//
// Env vars:
//   ANTHROPIC_API_KEY  (required for AI features)
//   TUTOR_PASSCODE     (optional; if set, requests must send the same value in x-tutor-passcode)
//   TUTOR_MODEL        (optional; defaults to claude-opus-5-5)
// When player logins are switched on (PLAYERS), only signed-in players (or the passcode) can use the tutor,
// so strangers can't spend your API key.
import Anthropic from '@anthropic-ai/sdk';
import { loginEnabled, verifyToken } from './_lib/accounts.js';
import { getStore } from './_lib/store.js';

const MODEL = process.env.TUTOR_MODEL || 'claude-opus-5-5';
let client;

const KID_RULES = `You are Professor Owl, a warm, playful math tutor for a gifted 7-year-old.
Rules you always follow:
- Use short sentences and simple words, but don't water down the ideas — this child loves real math.
- Be encouraging. Never say the child is bad at math.
- Stay on math, numbers, shapes, patterns, puzzles and closely related science. If asked about anything else, gently steer back to math.
- Never ask for or repeat personal information (full name, address, school, etc.). Never include links.
- Use plain text only: no markdown, no LaTeX. You may use a few emoji.`;

const PROMPTS = {
  explain: (b) => ({
    system: `${KID_RULES}
The child just got a question wrong. The correct answer and a worked solution are given and ARE CORRECT — never change the answer.
Your job: guess the most likely mistake from the child's answer (if they gave one), then explain the idea a DIFFERENT way from the worked steps — e.g. a picture in words, a story, or a smaller example. Max 110 words. End with one tiny check-question they can try in their head.`,
    user: `Question: ${b.question}\nCorrect answer: ${b.answer}\nChild's answer: ${b.given || '(they asked for help without answering)'}\nWorked steps already shown:\n- ${(b.steps || []).join('\n- ')}`,
  }),
  story: (b) => ({
    system: `${KID_RULES}
Rewrite a bare arithmetic question as a fun 1-3 sentence story problem.
STRICT: use exactly the same numbers in digits, the same operations, and the same answer. Do NOT add any other numbers (no "3 friends", no ages, no dates). Do NOT reveal the answer. End with a question mark. Output only the story.`,
    user: `Question: ${b.expression}\nThe child's first name (you may use it): ${b.name || 'Alex'}`,
  }),
  ask: (b) => ({
    system: `${KID_RULES}
Answer the child's question in at most 120 words. If a fun fact or a tiny experiment helps, include one. If you are not sure, say so.`,
    history: (b.history || []).filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string').slice(-6),
    user: b.message,
  }),
};

const clip = (v, n) => String(v ?? '').slice(0, n);

export default async function handler(req, res) {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
  const store = getStore();
  const needsLogin = loginEnabled() && !!store;
  if (req.method === 'GET') return send(200, { ok: !!process.env.ANTHROPIC_API_KEY, needsLogin });
  if (req.method !== 'POST') return send(405, { error: 'Method not allowed' });
  if (!process.env.ANTHROPIC_API_KEY) return send(503, { error: 'AI tutor is not configured' });
  const passOK = !!process.env.TUTOR_PASSCODE && req.headers['x-tutor-passcode'] === process.env.TUTOR_PASSCODE;
  const userOK = needsLogin && !!verifyToken(req.headers['x-mq-token'], store.secret);
  if (needsLogin && !passOK && !userOK) return send(401, { error: 'Log in to talk to Professor Owl' });
  if (!needsLogin && process.env.TUTOR_PASSCODE && !passOK) return send(401, { error: 'Wrong passcode' });

  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const build = PROMPTS[b.mode];
  if (!build) return send(400, { error: 'Unknown mode' });
  const p = build({
    question: clip(b.question, 400), answer: clip(b.answer, 60), given: clip(b.given, 60),
    steps: (Array.isArray(b.steps) ? b.steps : []).slice(0, 25).map((s) => clip(s, 300)),
    expression: clip(b.expression, 120), name: clip(b.name, 20).replace(/[^\p{L} '-]/gu, ''),
    message: clip(b.message, 300),
    history: (Array.isArray(b.history) ? b.history : []).map((m) => ({ role: m?.role, content: clip(m?.content, 800) })),
  });
  if (!p.user?.trim()) return send(400, { error: 'Empty request' });

  try {
    client ??= new Anthropic();
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // Short, fast answers suit a child; on refusal, the API retries on a fallback model automatically.
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: p.system,
      messages: [...(p.history || []), { role: 'user', content: p.user }],
    });
    if (response.stop_reason === 'refusal') return send(200, { text: "Hoo! Let's stick to math questions. What number puzzle shall we try? 🦉" });
    const text = response.content.filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
    return send(200, { text });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return send(429, { error: 'Professor Owl is busy — try again in a minute' });
    if (err instanceof Anthropic.AuthenticationError) return send(500, { error: 'AI key is not valid' });
    if (err instanceof Anthropic.APIError) return send(502, { error: 'AI service error' });
    return send(500, { error: 'Something went wrong' });
  }
}
