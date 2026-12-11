import { rand, fmt, choices, isMC, q } from '../util.js';

const RANGES = {
  1: [[2, 10], [1, 9]],
  2: [[11, 99], [1, 9]],
  3: [[20, 99], [10, 99]],
  4: [[100, 999], [10, 99]],
  5: [[200, 1000], [100, 999]],
  6: [[1000, 9999], [100, 999]],
  8: [[2000, 9999], [1000, 9999]],
  10: [[10000, 99999], [1000, 99999]],
};

/** Break-apart subtraction: take away the second number one place at a time. */
function breakApartSteps(a, b) {
  const steps = [`Break ${fmt(b)} into places and take away one part at a time.`];
  let cur = a;
  const s = String(b);
  for (let i = 0; i < s.length; i++) {
    const part = Number(s[i]) * 10 ** (s.length - 1 - i);
    if (!part) continue;
    steps.push(`${fmt(cur)} − ${fmt(part)} = ${fmt(cur - part)}`);
    cur -= part;
  }
  steps.push(`Check by adding back: ${fmt(cur)} + ${fmt(b)} = ${fmt(a)} ✓`);
  return steps;
}

export default {
  id: 'subtraction',
  name: 'Subtraction',
  emoji: '➖',
  color: '#4c9aff',
  blurb: 'Taking away — including going below zero into negative numbers!',
  generate(level) {
    let a, b;
    const negative = level === 7 || level === 9;
    if (negative) {
      const max = level === 7 ? 20 : 99;
      a = rand(1, max - 5); b = rand(a + 1, max);
    } else {
      const [[a1, a2], [b1, b2]] = RANGES[level] ?? RANGES[5];
      a = rand(a1, a2); b = rand(b1, Math.min(b2, a - 1));
      if (level === 5 && Math.random() < 0.35) a = 1000; // classic borrow-across-zeros
    }
    const ans = a - b;
    let steps;
    if (ans < 0) {
      steps = [
        `${fmt(b)} is bigger than ${fmt(a)}, so the answer will be <b>below zero</b> (negative).`,
        `Find the gap between them: ${fmt(b)} − ${fmt(a)} = ${fmt(b - a)}.`,
        `Start at ${fmt(a)} on the number line and walk ${fmt(b)} steps left. You pass 0 and land at <b>${fmt(ans)}</b>.`,
      ];
    } else {
      steps = breakApartSteps(a, b);
      steps.push(`So ${fmt(a)} − ${fmt(b)} = <b>${fmt(ans)}</b>.`);
    }
    return q({
      prompt: `${fmt(a)} − ${fmt(b)} = ?`,
      answer: ans,
      hint: ans < 0 ? 'You are taking away more than you have… think about a number line that goes below zero.' : `Try taking away ${fmt(b)} in pieces: hundreds, then tens, then ones.`,
      steps,
      mc: isMC(level) ? choices(ans, [ans + 10, ans - 10, ans + 1, -ans, ans + 100, ans - 1], { allowNegative: ans < 0 }) : null,
    });
  },
  lesson: {
    slides: [
      { title: 'Taking away', html: `<p>Subtraction means <b>taking away</b> or finding the <b>difference</b>.</p><p class="big">🍪🍪🍪🍪🍪 − 🍪🍪 = 🍪🍪🍪</p>` },
      { title: 'Break it apart', html: `<p>To do <b>1000 − 347</b>, take away one piece at a time:</p><p>1000 − 300 = 700<br>700 − 40 = 660<br>660 − 7 = <b>653</b></p>` },
      { title: 'Always check!', html: `<p>Adding undoes subtracting. If 1000 − 347 = 653, then 653 + 347 should be 1000. ✓</p>` },
      { title: 'Below zero 🥶', html: `<p>What is <b>5 − 12</b>? Numbers keep going below 0: −1, −2, −3…</p><p>Start at 5, walk 12 steps left, you land on <b>−7</b>.</p><p>Thermometers use negative numbers on cold days!</p>` },
    ],
  },
};
