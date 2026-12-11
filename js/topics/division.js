import { rand, pick, fmt, choices, isMC, q } from '../util.js';

/** Chunking: repeatedly subtract big friendly multiples of the divisor. */
function chunkSteps(n, d) {
  const steps = [`How many ${d}s fit into ${fmt(n)}? Let's take away big chunks of ${d}s.`];
  let rem = n, total = 0;
  for (let p = String(n).length; p >= 0; p--) {
    const unit = 10 ** p;
    const k = Math.floor(rem / (d * unit));
    if (k > 0) {
      const chunk = k * unit * d;
      steps.push(`${fmt(k * unit)} × ${d} = ${fmt(chunk)}. Take it away: ${fmt(rem)} − ${fmt(chunk)} = ${fmt(rem - chunk)}.`);
      rem -= chunk; total += k * unit;
    }
  }
  return { steps, q: total, r: rem };
}

export default {
  id: 'division',
  name: 'Division',
  emoji: '➗',
  color: '#a259ff',
  blurb: 'Sharing fairly — how many groups, and what\'s left over.',
  generate(level) {
    // Divisibility-rule question
    if (level === 9 && Math.random() < 0.5) {
      const d = pick([3, 9, 4]);
      const right = d * rand(20, 333);
      const wrongs = [];
      while (wrongs.length < 3) { const w = rand(100, 999); if (w % d && !wrongs.includes(w)) wrongs.push(w); }
      const rule = { 3: 'its digits add up to a multiple of 3', 9: 'its digits add up to a multiple of 9', 4: 'its last two digits make a multiple of 4' }[d];
      const sum = [...String(right)].reduce((a, c) => a + Number(c), 0);
      return q({
        prompt: `Which number can be divided by ${d} with nothing left over?`,
        answer: right,
        hint: `A number divides by ${d} if ${rule}.`,
        steps: [
          `Rule: a number divides by ${d} if ${rule}.`,
          d === 4 ? `${fmt(right)} ends in ${String(right).slice(-2)}, and ${String(right).slice(-2)} ÷ 4 = ${Number(String(right).slice(-2)) / 4}. ✓` : `${fmt(right)}: ${[...String(right)].join(' + ')} = ${sum}, and ${sum} ÷ ${d} = ${sum / d}. ✓`,
          `So <b>${fmt(right)}</b> is the one. (${fmt(right)} ÷ ${d} = ${fmt(right / d)})`,
        ],
        mc: choices(right, wrongs),
      });
    }
    let d, quotient, r = 0;
    if (level <= 4) {
      const maxT = [0, 2, 5, 10, 12][level];
      d = level === 1 ? 2 : rand(2, maxT); quotient = rand(1, level === 1 ? 10 : maxT);
    } else if (level === 5) { d = rand(2, 9); quotient = rand(2, 9); r = rand(1, d - 1); }
    else if (level === 6) { d = rand(2, 9); quotient = rand(11, Math.floor(99 / d)); }
    else if (level === 7) { d = rand(2, 9); quotient = rand(Math.ceil(100 / d), Math.floor(999 / d)); }
    else if (level === 8) { d = rand(3, 9); quotient = rand(Math.ceil(100 / d), Math.floor(990 / d)); r = rand(1, d - 1); }
    else if (level === 9) { d = pick([10, 100]); quotient = rand(2, 99); }
    else { d = rand(11, 25); quotient = rand(11, 60); }
    const n = d * quotient + r;
    const remainderQ = r > 0;
    const ans = remainderQ ? `${quotient} r ${r}` : quotient;
    let steps;
    if (level <= 4) {
      steps = [`${n} ÷ ${d} asks: <b>how many groups of ${d}</b> make ${n}?`, `Think of your times tables: ${d} × ? = ${n}.`, `${d} × ${quotient} = ${n}, so ${n} ÷ ${d} = <b>${quotient}</b>.`];
    } else {
      const c = chunkSteps(n, d);
      steps = c.steps;
      steps.push(remainderQ ? `We took away ${quotient} groups of ${d}, and <b>${r}</b> is left over (too small for another ${d}). Answer: <b>${quotient} r ${r}</b>.` : `Add up the chunks: <b>${fmt(quotient)}</b> groups of ${d}. Check: ${fmt(quotient)} × ${d} = ${fmt(n)} ✓`);
    }
    return q({
      prompt: remainderQ ? `${fmt(n)} ÷ ${d} = ? <small>(write the remainder like <code>3 r 2</code>)</small>` : `${fmt(n)} ÷ ${fmt(d)} = ?`,
      answer: ans,
      answerType: remainderQ ? 'remainder' : 'number',
      hint: remainderQ ? `Find the biggest multiple of ${d} that fits in ${n}. What's left is the remainder.` : `Ask yourself: ${d} times what makes ${fmt(n)}?`,
      steps,
      mc: isMC(level) ? (remainderQ
        ? choices(ans, [`${quotient} r ${(r + 1) % d || 1}`, `${quotient + 1} r ${r}`, `${quotient - 1} r ${r}`, `${quotient} r 0`])
        : choices(quotient, [quotient + 1, quotient - 1, quotient + 10, quotient * 2, d])) : null,
    });
  },
  lesson: {
    slides: [
      { title: 'Fair sharing', html: `<p>12 ÷ 3 means: share 12 sweets between 3 friends. Each gets <b>4</b>.</p><p class="big">🍬🍬🍬🍬 | 🍬🍬🍬🍬 | 🍬🍬🍬🍬</p>` },
      { title: 'Division undoes multiplication', html: `<p>If 6 × 7 = 42, then 42 ÷ 7 = 6 and 42 ÷ 6 = 7.</p><p>Knowing your times tables makes division easy!</p>` },
      { title: 'Leftovers (remainders)', html: `<p>17 ÷ 5: three 5s make 15, and <b>2</b> is left over.</p><p>We write <b>3 r 2</b>.</p>` },
      { title: 'Chunking big numbers', html: `<p>84 ÷ 4: take away 20 fours (80), leaving 4. Take away 1 more four. Total = 20 + 1 = <b>21</b>.</p>` },
    ],
  },
};
