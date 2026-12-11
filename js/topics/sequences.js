import { rand, pick, fmt, choices, isMC, q } from '../util.js';

export const fib = (n) => { let a = 1, b = 1; for (let i = 2; i < n; i++) [a, b] = [b, a + b]; return n <= 2 ? 1 : b; };
const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));

function fibQ(level) {
  const n = level <= 3 ? rand(5, 8) : level <= 6 ? rand(9, 14) : rand(15, 20);
  const seq = Array.from({ length: n }, (_, i) => fib(i + 1));
  const ans = seq[n - 1];
  const steps = [
    'Fibonacci rule: start with 1, 1. Each new number is the <b>sum of the two before it</b>.',
    ...seq.slice(2).map((v, i) => `${ordinal(i + 3)}: ${fmt(seq[i])} + ${fmt(seq[i + 1])} = ${fmt(v)}`),
    `So the ${ordinal(n)} Fibonacci number is <b>${fmt(ans)}</b>.`,
  ];
  return q({
    prompt: `The Fibonacci numbers go 1, 1, 2, 3, 5, … <br>What is the <b>${ordinal(n)}</b> Fibonacci number?`,
    answer: ans,
    hint: 'Keep adding the last two numbers together. Count carefully!',
    steps,
    mc: isMC(level) ? choices(ans, [fib(n - 1), fib(n + 1), ans + 1, ans - 1, fib(n - 1) * 2]) : null,
  });
}

function showSeq(terms) { return terms.map(fmt).join(', ') + ', ?'; }

export default {
  id: 'sequences',
  name: 'Patterns & Fibonacci',
  emoji: '🌀',
  color: '#ffab00',
  blurb: 'Number patterns, the famous Fibonacci sequence, square and triangle numbers.',
  generate(level) {
    if ([3, 6, 10].includes(level) && Math.random() < 0.7) return fibQ(level);
    let terms, ans, rule, steps;
    const len = 5;
    if (level <= 2) {
      const step = level === 1 ? pick([2, 5, 10]) : rand(3, 9);
      const start = rand(0, 20);
      terms = Array.from({ length: len }, (_, i) => start + i * step); ans = start + len * step;
      rule = `add ${step} each time`;
    } else if (level === 4) {
      const step = rand(3, 12), start = rand(60, 120);
      terms = Array.from({ length: len }, (_, i) => start - i * step); ans = start - len * step;
      rule = `take away ${step} each time`;
      if (ans < 0) { terms = terms.map((t) => t + len * step); ans += len * step; }
    } else if (level === 5) {
      if (Math.random() < 0.5) { const s = rand(1, 5); terms = Array.from({ length: len }, (_, i) => (s + i) ** 2); ans = (s + len) ** 2; rule = 'these are <b>square numbers</b> (1×1, 2×2, 3×3, …)'; }
      else { const s = rand(1, 5); terms = Array.from({ length: len }, (_, i) => s * 2 ** i); ans = s * 2 ** len; rule = '<b>double</b> each time'; }
    } else if (level === 7) {
      if (Math.random() < 0.5) { const s = rand(1, 4); const t = (k) => (k * (k + 1)) / 2; terms = Array.from({ length: len }, (_, i) => t(s + i)); ans = t(s + len); rule = 'these are <b>triangle numbers</b>: add 1 more each time (+2, +3, +4, …)'; }
      else { const s = rand(1, 3); terms = Array.from({ length: len }, (_, i) => s * 3 ** i); ans = s * 3 ** len; rule = '<b>multiply by 3</b> each time'; }
    } else if (level === 8) {
      const start = rand(1, 20), d0 = rand(1, 4);
      terms = [start]; for (let i = 1; i < len; i++) terms.push(terms[i - 1] + d0 + (i - 1));
      ans = terms[len - 1] + d0 + (len - 1);
      rule = `the jumps grow by 1 each time (+${d0}, +${d0 + 1}, +${d0 + 2}, …)`;
    } else if (level === 9) {
      const a = rand(1, 10), d = rand(2, 9), n = pick([10, 20, 50, 100]);
      const nth = a + (n - 1) * d;
      return q({
        prompt: `In the pattern ${[0, 1, 2, 3].map((i) => a + i * d).join(', ')}, … what is the <b>${ordinal(n)}</b> number?`,
        answer: nth,
        hint: `How many jumps of ${d} do you need to get from the 1st number to the ${ordinal(n)}?`,
        steps: [`The pattern adds ${d} each time.`, `To get from the 1st number to the ${ordinal(n)}, you make ${n - 1} jumps.`, `${n - 1} jumps of ${d} = ${n - 1} × ${d} = ${fmt((n - 1) * d)}.`, `Start at ${a}: ${a} + ${fmt((n - 1) * d)} = <b>${fmt(nth)}</b>.`],
        mc: isMC(level) ? choices(nth, [a + n * d, nth - d, n * d, nth + 1]) : null,
      });
    } else { // 10 (non-fib): sum of odd numbers
      const n = rand(5, 15);
      const odds = Array.from({ length: n }, (_, i) => 2 * i + 1);
      return q({
        prompt: `What is ${odds.length > 6 ? odds.slice(0, 4).join(' + ') + ' + … + ' + odds[n - 1] : odds.join(' + ')}?`,
        answer: n * n,
        hint: 'Try small ones first: 1 + 3 = ?, 1 + 3 + 5 = ?, 1 + 3 + 5 + 7 = ? Do you see a pattern?',
        steps: ['Look at the pattern: 1 = 1, 1 + 3 = 4, 1 + 3 + 5 = 9, 1 + 3 + 5 + 7 = 16.', 'Those are square numbers! Adding the first <i>n</i> odd numbers gives <i>n</i> × <i>n</i>.', `Here we have ${n} odd numbers (from 1 up to ${odds[n - 1]}).`, `${n} × ${n} = <b>${n * n}</b>.`],
        mc: isMC(level) ? choices(n * n, [(n - 1) ** 2, (n + 1) ** 2, n * n + 1, n * (n + 1)]) : null,
      });
    }
    const diffs = terms.slice(1).map((t, i) => t - terms[i]);
    steps = [
      `Look at how each number changes: ${diffs.map((d) => (d >= 0 ? '+' : '−') + fmt(Math.abs(d))).join(', ')}.`,
      `The rule: ${rule}.`,
      `Apply it to the last number (${fmt(terms[terms.length - 1])}) → <b>${fmt(ans)}</b>.`,
    ];
    return q({
      prompt: `What comes next?<br><span class="seq">${showSeq(terms)}</span>`,
      answer: ans,
      hint: 'Look at the jump from each number to the next one.',
      steps,
      mc: isMC(level) ? choices(ans, [ans + 1, ans - 1, ans + diffs[diffs.length - 1], terms[terms.length - 1] + diffs[0], ans + 2]) : null,
    });
  },
  lesson: {
    slides: [
      { title: 'Spot the pattern', html: `<p>2, 4, 6, 8, … what's next? Each number jumps by <b>+2</b>, so the next is <b>10</b>.</p><p>Always look at the <b>jumps</b> between numbers.</p>` },
      { title: 'Fibonacci 🌻', html: `<p>Start with 1, 1. Each new number = the two before it added together:</p><p class="big">1, 1, 2, 3, 5, 8, 13, 21, 34…</p><p>Sunflower seeds, pinecones and pineapples grow in Fibonacci spirals!</p>` },
      { title: 'Square numbers', html: `<p>1, 4, 9, 16, 25… are <b>square numbers</b> because you can arrange that many dots in a square.</p><p class="big">⚫⚫⚫<br>⚫⚫⚫<br>⚫⚫⚫</p><p>3 × 3 = 9</p>` },
      { title: 'Triangle numbers', html: `<p>1, 3, 6, 10, 15… make triangles of dots. The jumps grow: +2, +3, +4, +5…</p><p class="big">⚫<br>⚫⚫<br>⚫⚫⚫</p>` },
      { title: 'A secret 🤫', html: `<p>Add odd numbers: 1 + 3 = 4, 1 + 3 + 5 = 9, 1 + 3 + 5 + 7 = 16…</p><p>You always get a <b>square number</b>! Can you figure out why?</p>` },
    ],
  },
};
