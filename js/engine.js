// Game state, adaptive difficulty, XP and badges. No DOM access here.
import { TOPICS, MAX_LEVEL, topicById } from './topics/index.js';
import { pick } from './util.js';

// Guests save on this device only. A signed-in player has their own copy here too, kept in step with the server.
const GUEST_KEY = 'mathquest.v1';
let KEY = GUEST_KEY;
export const useProfile = (user) => { KEY = user ? `${GUEST_KEY}@${user}` : GUEST_KEY; };
export const forgetProfile = (user) => localStorage.removeItem(user ? `${GUEST_KEY}@${user}` : GUEST_KEY);
let onSaved = null;
/** Called after every save, e.g. to send progress to the server. */
export const onSave = (fn) => { onSaved = fn; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const RANKS = ['Number Newbie', 'Counting Cadet', 'Sum Explorer', 'Pattern Detective', 'Prime Hunter', 'Fraction Wizard', 'Algebra Knight', 'Math Master', 'Number Legend', 'Infinity Champion'];
export const AVATARS = ['🦉', '🦊', '🐼', '🦄', '🐉', '🚀', '🤖', '🐙', '🦖', '🐧'];

const fresh = () => ({
  name: '', avatar: '🦉', xp: 0, streak: 0, bestStreak: 0, answered: 0, correct: 0,
  bossWins: 0, lightningBest: 0, badges: [], lessonsDone: [],
  topics: Object.fromEntries(TOPICS.map((t) => [t.id, { rating: 2, seen: 0, correct: 0 }])),
  history: [],
  settings: { enabled: TOPICS.map((t) => t.id), sound: true, readAloud: true, ai: true, story: true, passcode: '' },
});

/** Fill in anything missing, so newly added topics/settings appear for existing players. */
export function hydrate(s) {
  const base = fresh();
  if (!s || typeof s !== 'object') return base;
  return { ...base, ...s, topics: { ...base.topics, ...s.topics }, settings: { ...base.settings, ...s.settings } };
}
export function load() {
  try { return hydrate(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); }
}
/** Save on this device only. */
export const saveLocal = (s) => localStorage.setItem(KEY, JSON.stringify(s));
/** Save on this device, and to the server when signed in. */
export const save = (s) => { saveLocal(s); onSaved?.(s); };
export const reset = () => fresh();
export const hasProgress = (s) => s.answered > 0 || s.lessonsDone.length > 0;

export const topicLevel = (s, id) => clamp(Math.round(s.topics[id]?.rating ?? 1), 1, MAX_LEVEL);
export const playerLevel = (xp) => Math.floor(Math.sqrt(xp / 60)) + 1;
export const xpForLevel = (lvl) => 60 * (lvl - 1) ** 2;
export const rank = (xp) => RANKS[Math.min(RANKS.length - 1, playerLevel(xp) - 1)];

/**
 * Choose the next question.
 * mode: 'adventure' (mixed topics, jumbled difficulty) | 'practice' (one topic) | 'lightning' (quick, slightly easier)
 */
export function nextQuestion(s, mode, { topicId, count = 0, sameAs } = {}) {
  let topic, offset = 0, boss = false;
  if (sameAs) { topic = topicById(sameAs.topicId); offset = 0; }
  else if (mode === 'practice') { topic = topicById(topicId); offset = pick([-1, 0, 0, 0, 1]); }
  else {
    const enabled = TOPICS.filter((t) => s.settings.enabled.includes(t.id));
    const pool = enabled.length ? enabled : TOPICS;
    // Favour topics practised less, so everything gets attention.
    const weights = pool.map((t) => 1 / (1 + s.topics[t.id].seen / 8));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    topic = pool.find((t, i) => (r -= weights[i]) <= 0) ?? pool[0];
    if (mode === 'lightning') offset = pick([-2, -1, -1, 0]);
    else {
      boss = count > 0 && count % 7 === 6; // every 7th question is a boss
      offset = boss ? 2 : pick([-2, -1, 0, 0, 0, 1, 1, 2]); // the "jumble" of easy and hard
    }
  }
  const level = sameAs ? sameAs.level : clamp(topicLevel(s, topic.id) + offset, 1, MAX_LEVEL);
  const question = topic.generate(level);
  return { ...question, topicId: topic.id, level, boss, id: Math.random().toString(36).slice(2) };
}

/** Record an answer. attempts: 1 = first try. Returns { xpGained, newBadges, levelUp, rankUp }. */
export function record(s, q, correct, attempts, given, { mode } = {}) {
  const t = s.topics[q.topicId];
  const before = topicLevel(s, q.topicId);
  const prevPlayer = playerLevel(s.xp);
  const above = q.level - t.rating; // how hard this was relative to current skill
  t.seen++; s.answered++;
  let xp = 0;
  if (correct) {
    t.correct++; s.correct++;
    s.streak = attempts === 1 ? s.streak + 1 : 0;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    // Placement boost: early on, climb quickly so a strong player isn't bored.
    const boost = t.seen <= 8 ? 0.6 : 0.3;
    t.rating += attempts === 1 ? boost + Math.max(0, above) * 0.15 : 0.05;
    xp = (attempts === 1 ? 10 : 4) * q.level * (q.boss ? 2 : 1) + Math.min(s.streak, 10) * 2;
    if (q.boss && attempts === 1) s.bossWins++;
  } else {
    s.streak = 0;
    t.rating -= above < 0 ? 0.45 : 0.25; // missing an easier one counts more
  }
  t.rating = clamp(t.rating, 1, MAX_LEVEL + 0.4);
  if (mode === 'lightning' && correct) xp = Math.round(xp / 2);
  s.xp += xp;
  s.history.unshift({ ts: Date.now(), topicId: q.topicId, level: q.level, prompt: q.prompt, answer: q.answer, given: String(given ?? ''), correct, attempts });
  s.history = s.history.slice(0, 300);
  const newBadges = checkBadges(s);
  save(s);
  return { xpGained: xp, newBadges, levelUp: topicLevel(s, q.topicId) > before ? topicLevel(s, q.topicId) : null, rankUp: playerLevel(s.xp) > prevPlayer ? rank(s.xp) : null };
}

export const BADGES = [
  { id: 'first', emoji: '⭐', name: 'First Star', desc: 'Get your first answer right', test: (s) => s.correct >= 1 },
  { id: 'streak5', emoji: '🔥', name: 'On Fire', desc: '5 in a row on the first try', test: (s) => s.bestStreak >= 5 },
  { id: 'streak15', emoji: '☄️', name: 'Unstoppable', desc: '15 in a row on the first try', test: (s) => s.bestStreak >= 15 },
  { id: 'fifty', emoji: '🎯', name: 'Half Century', desc: 'Answer 50 questions correctly', test: (s) => s.correct >= 50 },
  { id: 'hundred', emoji: '💯', name: 'Centurion', desc: 'Answer 100 questions correctly', test: (s) => s.correct >= 100 },
  { id: 'boss', emoji: '👾', name: 'Boss Beater', desc: 'Beat a boss question on the first try', test: (s) => s.bossWins >= 1 },
  { id: 'boss10', emoji: '🏰', name: 'Castle Crusher', desc: 'Beat 10 boss questions', test: (s) => s.bossWins >= 10 },
  { id: 'fib', emoji: '🌻', name: 'Fibonacci Fan', desc: 'Reach level 5 in Patterns & Fibonacci', test: (s) => topicLevel(s, 'sequences') >= 5 },
  { id: 'prime', emoji: '🔑', name: 'Prime Hunter', desc: 'Reach level 5 in Primes & Factors', test: (s) => topicLevel(s, 'primes') >= 5 },
  { id: 'all5', emoji: '🌈', name: 'All-Rounder', desc: 'Reach level 5 in every topic', test: (s) => TOPICS.every((t) => topicLevel(s, t.id) >= 5) },
  { id: 'max', emoji: '👑', name: 'Top of the Mountain', desc: 'Reach level 10 in any topic', test: (s) => TOPICS.some((t) => topicLevel(s, t.id) >= 10) },
  { id: 'lightning20', emoji: '⚡', name: 'Lightning Brain', desc: 'Score 20+ in a Lightning Round', test: (s) => s.lightningBest >= 20 },
  { id: 'scholar', emoji: '📚', name: 'Scholar', desc: 'Finish 5 lessons', test: (s) => s.lessonsDone.length >= 5 },
];

export function checkBadges(s) {
  const got = BADGES.filter((b) => !s.badges.includes(b.id) && b.test(s));
  s.badges.push(...got.map((b) => b.id));
  return got;
}
