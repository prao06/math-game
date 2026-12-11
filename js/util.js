// Shared helpers for question generators.
export const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : String(n));
export const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
export const lcm = (a, b) => (a * b) / gcd(a, b);
export const isPrime = (n) => {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
};
export const factorsOf = (n) => {
  const f = [];
  for (let i = 1; i <= n; i++) if (n % i === 0) f.push(i);
  return f;
};
export const primeFactors = (n) => {
  const f = [];
  let d = 2;
  while (n > 1) {
    while (n % d === 0) { f.push(d); n /= d; }
    d++;
  }
  return f;
};

/**
 * Build 4 unique multiple-choice options containing the answer.
 * `distractors` may contain duplicates / the answer / invalid values; they are filtered.
 */
export function choices(answer, distractors, { allowNegative = false } = {}) {
  const key = (v) => String(v);
  const seen = new Set([key(answer)]);
  const out = [answer];
  for (const d of shuffle(distractors)) {
    if (out.length >= 4) break;
    if (d === undefined || d === null || Number.isNaN(d)) continue;
    if (typeof d === 'number' && !allowNegative && d < 0) continue;
    if (seen.has(key(d))) continue;
    seen.add(key(d));
    out.push(d);
  }
  // Pad numerics if we still lack options.
  let bump = 1;
  while (out.length < 4 && typeof answer === 'number') {
    const c = answer + bump * (bump % 2 ? 1 : -1) * 2;
    bump++;
    if ((allowNegative || c >= 0) && !seen.has(key(c))) { seen.add(key(c)); out.push(c); }
  }
  return shuffle(out).map((v) => (typeof v === 'number' ? fmt(v) : String(v)));
}

/** Decide multiple-choice vs. type-the-answer. Lower levels lean MC. */
export const mcChance = (level) => Math.max(0.15, 0.6 - level * 0.05);
export const isMC = (level) => Math.random() < mcChance(level);

/** Standard question object factory. */
export function q({ prompt, answer, steps, hint, mc = null, visual = '', answerType = 'number', accept = [] }) {
  return {
    prompt,
    visual,
    answer: typeof answer === 'number' ? fmt(answer) : String(answer),
    answerType, // 'number' | 'text' | 'fraction' | 'fraction-exact' | 'remainder'
    accept: accept.map(String),
    kind: mc ? 'mc' : 'input',
    choices: mc || null,
    steps,
    hint,
  };
}

/** Column addition steps for non-negative integers. */
export function columnAddSteps(nums) {
  const places = ['ones', 'tens', 'hundreds', 'thousands', 'ten-thousands', 'hundred-thousands'];
  const width = Math.max(...nums.map((n) => String(n).length));
  const steps = [`Line the numbers up by place value: ${nums.map(fmt).join(' + ')}.`];
  let carry = 0;
  const digits = [];
  for (let p = 0; p < width; p++) {
    const ds = nums.map((n) => Math.floor(n / 10 ** p) % 10);
    const sum = ds.reduce((a, b) => a + b, 0) + carry;
    const parts = ds.join(' + ') + (carry ? ` + ${carry} (carried)` : '');
    const write = sum % 10;
    const newCarry = Math.floor(sum / 10);
    steps.push(`<b>${places[p] ?? '10^' + p}:</b> ${parts} = ${sum}` + (newCarry ? ` → write <b>${write}</b>, carry <b>${newCarry}</b>` : ` → write <b>${write}</b>`));
    digits.unshift(write);
    carry = newCarry;
  }
  if (carry) { steps.push(`Nothing left to add, so the carried <b>${carry}</b> goes at the front.`); digits.unshift(carry); }
  return steps;
}
