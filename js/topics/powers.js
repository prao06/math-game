import { rand, pick, fmt, choices, isMC, q } from '../util.js';

const sup = (n) => `<sup>${n}</sup>`;
function powSteps(b, e) {
  const steps = [`${b}${sup(e)} means multiply ${b} by itself, ${e} times: ${Array(e).fill(b).join(' × ')}.`];
  let v = b;
  for (let i = 1; i < e; i++) { steps.push(`${fmt(v)} × ${b} = ${fmt(v * b)}`); v *= b; }
  steps.push(`So ${b}${sup(e)} = <b>${fmt(v)}</b>.`);
  return steps;
}

export default {
  id: 'powers',
  name: 'Powers & Roots',
  emoji: '⚡',
  color: '#ff5630',
  blurb: 'Squares, cubes, square roots and powers of 2 and 10.',
  generate(level) {
    let b, e, prompt, ans, steps, hint;
    const sqrtQ = (max) => {
      const r = rand(2, max), n = r * r;
      return q({ prompt: `What is the <b>square root</b> of ${fmt(n)}? <small>(√${fmt(n)})</small>`, answer: r, hint: `Which number times itself makes ${fmt(n)}?`, steps: [`The square root asks: what number × itself = ${fmt(n)}?`, r > 10 ? `${r - 1} × ${r - 1} = ${(r - 1) ** 2} (too small), ${r} × ${r} = ${fmt(n)} ✓` : `${r} × ${r} = ${n} ✓`, `So √${fmt(n)} = <b>${r}</b>.`], mc: isMC(level) ? choices(r, [r + 1, r - 1, n / 2, r * 2]) : null });
    };
    switch (level) {
      case 1: b = rand(1, 5); e = 2; break;
      case 2: b = rand(2, 10); e = 2; break;
      case 3: return sqrtQ(10);
      case 4: b = rand(1, 5); e = 3; break;
      case 5: b = 2; e = rand(3, 10); break;
      case 6: b = rand(11, 20); e = 2; break;
      case 7: {
        const z = rand(2, 9);
        return q({ prompt: `10${sup(z)} = ?`, answer: 10 ** z, hint: 'Count the zeros!', steps: [`10${sup(z)} means ${z} tens multiplied together.`, `Every × 10 adds a zero, so we get a 1 followed by <b>${z} zeros</b>.`, `10${sup(z)} = <b>${fmt(10 ** z)}</b>.`], mc: choices(10 ** z, [10 ** (z - 1), 10 ** (z + 1), 10 * z]) });
      }
      case 8: return sqrtQ(20);
      case 9: [b, e] = pick([[3, 3], [3, 4], [4, 3], [5, 3], [2, 11], [2, 12], [6, 3], [3, 5], [7, 3]]); break;
      default: {
        const a = rand(12, 30), c = rand(2, Math.min(11, a - 1));
        return q({ prompt: `${a}${sup(2)} − ${c}${sup(2)} = ?`, answer: a * a - c * c, hint: `Secret trick: a² − b² = (a + b) × (a − b).`, steps: [`Trick: a² − b² = (a + b) × (a − b).`, `(${a} + ${c}) × (${a} − ${c}) = ${a + c} × ${a - c}.`, `${a + c} × ${a - c} = <b>${fmt(a * a - c * c)}</b>.`, `Check: ${a * a} − ${c * c} = ${a * a - c * c} ✓`], mc: null });
      }
    }
    ans = b ** e;
    prompt = level === 1 || level === 2 ? `${b} × ${b} = ? <small>(${b} squared, ${b}${sup(2)})</small>` : `${b}${sup(e)} = ?`;
    hint = `Multiply ${b} by itself ${e} times.`;
    steps = powSteps(b, e);
    if (level === 6) steps.splice(1, 0, `Tip: ${b}${sup(2)} = (${b - 10} + 10)${sup(2)} = 100 + 2×10×${b - 10} + ${b - 10}${sup(2)} = 100 + ${20 * (b - 10)} + ${(b - 10) ** 2}.`);
    return q({ prompt, answer: ans, hint, steps, mc: isMC(level) ? choices(ans, [b * e, ans + b, ans - b, b ** (e + 1), b ** (e - 1)]) : null });
  },
  lesson: {
    slides: [
      { title: 'Squares', html: `<p>4 squared (4<sup>2</sup>) = 4 × 4 = 16. It's called "squared" because 16 dots make a 4-by-4 square!</p>` },
      { title: 'Powers', html: `<p>2<sup>5</sup> means 2 × 2 × 2 × 2 × 2 = <b>32</b>.</p><p>The small number (the <b>exponent</b>) says how many times to multiply.</p>` },
      { title: 'Doubling is powerful 🌾', html: `<p>Powers of 2: 2, 4, 8, 16, 32, 64, 128, 256, 512, <b>1024</b>!</p><p>Doubling grows super fast. Computers use powers of 2 everywhere.</p>` },
      { title: 'Square roots', html: `<p>The square root (√) goes backwards: √49 = 7 because 7 × 7 = 49.</p>` },
      { title: 'Powers of 10', html: `<p>10<sup>6</sup> = 1,000,000 (one million) — a 1 with 6 zeros.</p><p>A googol is 10<sup>100</sup>: a 1 with 100 zeros!</p>` },
    ],
  },
};
