import { rand, pick, fmt, choices, isMC, q } from '../util.js';

function tableSteps(a, b) {
  const steps = [`${a} × ${b} means <b>${b} group${b === 1 ? '' : 's'} of ${a}</b>.`];
  if (b <= 6) {
    const counts = Array.from({ length: b }, (_, i) => a * (i + 1));
    steps.push(`Skip-count by ${a}: ${counts.join(', ')}.`);
  } else if (a === 9 || b === 9) {
    const other = a === 9 ? b : a;
    steps.push(`Nines trick: ${other} × 10 = ${other * 10}, then take away one ${other}: ${other * 10} − ${other} = ${other * 9}.`);
  } else {
    const half = Math.floor(b / 2);
    steps.push(`Split ${b} into ${half} + ${b - half}.`);
    steps.push(`${a} × ${half} = ${a * half} and ${a} × ${b - half} = ${a * (b - half)}.`);
    steps.push(`Add them: ${a * half} + ${a * (b - half)} = ${a * b}.`);
  }
  steps.push(`So ${a} × ${b} = <b>${a * b}</b>.`);
  return steps;
}

/** Distributive: break the second factor into place-value pieces. */
function distributeSteps(a, b) {
  const s = String(b);
  const parts = [...s].map((d, i) => Number(d) * 10 ** (s.length - 1 - i)).filter(Boolean);
  const steps = [`Break ${fmt(b)} into ${parts.map(fmt).join(' + ')}.`];
  const products = parts.map((p) => a * p);
  parts.forEach((p, i) => steps.push(`${fmt(a)} × ${fmt(p)} = ${fmt(products[i])}`));
  steps.push(`Add the pieces: ${products.map(fmt).join(' + ')} = <b>${fmt(a * b)}</b>.`);
  return steps;
}

export default {
  id: 'multiplication',
  name: 'Multiplication',
  emoji: '✖️',
  color: '#36b37e',
  blurb: 'Groups of groups — times tables, tricks and big multiplications.',
  generate(level) {
    let a, b, steps;
    if (level <= 4) {
      const maxT = [0, 5, 5, 10, 12][level];
      a = level === 1 ? pick([1, 2, 5, 10]) : rand(2, maxT);
      b = rand(level === 1 ? 1 : 2, level === 1 ? 5 : maxT);
      steps = tableSteps(a, b);
    } else if (level === 6) {
      a = rand(2, 999); b = pick([10, 100, 1000]);
      const zeros = String(b).length - 1;
      steps = [`Multiplying by ${fmt(b)} shifts every digit ${zeros} place${zeros > 1 ? 's' : ''} to the left.`, `That's the same as sticking ${zeros} zero${zeros > 1 ? 's' : ''} on the end of ${fmt(a)}.`, `So ${fmt(a)} × ${fmt(b)} = <b>${fmt(a * b)}</b>.`];
    } else if (level === 10 && Math.random() < 0.5) {
      a = pick([15, 25, 35, 45, 55, 65, 75, 85, 95]); b = a;
      const t = Math.floor(a / 10);
      steps = [`Squares that end in 5 have a secret trick!`, `Take the tens digit (${t}) and multiply by the next number up: ${t} × ${t + 1} = ${t * (t + 1)}.`, `Stick 25 on the end: <b>${t * (t + 1)}25</b>.`, `Check the long way: ${a} × ${a} = ${fmt(a * a)} ✓`];
    } else {
      const r = { 5: [[11, 99], [2, 9]], 7: [[100, 999], [2, 9]], 8: [[11, 99], [11, 99]], 9: [[100, 999], [11, 99]], 10: [[1000, 9999], [2, 9]] }[level];
      a = rand(...r[0]); b = rand(...r[1]);
      // For a×1-digit, break apart the big number instead (feels more natural).
      steps = String(b).length === 1 ? distributeSteps(b, a) : distributeSteps(a, b);
      if (String(b).length === 1) steps[steps.length - 1] = `Add the pieces → ${fmt(a)} × ${b} = <b>${fmt(a * b)}</b>.`;
    }
    const ans = a * b;
    return q({
      prompt: `${fmt(a)} × ${fmt(b)} = ?`,
      answer: ans,
      hint: level <= 4 ? `Think of ${b} groups of ${a}.` : `Break one number into easier pieces (tens and ones), multiply each piece, then add.`,
      steps,
      mc: isMC(level) ? choices(ans, [ans + a, ans - a, ans + b, ans - b, ans + 10, (a + 1) * b, a * (b - 1)]) : null,
    });
  },
  lesson: {
    slides: [
      { title: 'Groups of things', html: `<p><b>3 × 4</b> means 3 groups of 4 (or 4 groups of 3 — same answer!).</p><p class="big">🟦🟦🟦🟦<br>🟦🟦🟦🟦<br>🟦🟦🟦🟦</p><p>That's 12 squares.</p>` },
      { title: 'Order doesn\'t matter', html: `<p>3 × 4 = 4 × 3. Turn the rectangle sideways and it's the same number of squares.</p><p>Mathematicians call this the <b>commutative</b> property.</p>` },
      { title: 'Break it apart', html: `<p><b>34 × 6</b> is tricky… so split 34 into 30 + 4.</p><p>30 × 6 = 180<br>4 × 6 = 24<br>180 + 24 = <b>204</b></p>` },
      { title: 'The 9s trick', html: `<p>7 × 9? Do 7 × 10 = 70, then take away one 7 → <b>63</b>.</p><p>Bonus: the digits of 9× answers add to 9! (6 + 3 = 9)</p>` },
      { title: 'Squaring numbers ending in 5 ✨', html: `<p>35 × 35: take 3, times the next number (4) = 12, then put 25 on the end → <b>1225</b>.</p>` },
    ],
  },
};
