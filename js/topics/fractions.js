import { rand, pick, fmt, choices, gcd, lcm, q, shuffle } from '../util.js';

const frac = (n, d) => `${n}/${d}`;
const simp = (n, d) => { const g = gcd(n, d); return [n / g, d / g]; };
const show = (n, d) => (d === 1 ? String(n) : frac(n, d));
const html = (n, d) => (d === 1 ? String(n) : `<span class="frac"><sup>${n}</sup>⁄<sub>${d}</sub></span>`);

function pie(n, d) {
  const r = 60, cx = 70, cy = 70;
  let paths = '';
  for (let i = 0; i < d; i++) {
    const a0 = (i / d) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / d) * 2 * Math.PI - Math.PI / 2;
    const large = 1 / d > 0.5 ? 1 : 0;
    const p = d === 1 ? `<circle cx="${cx}" cy="${cy}" r="${r}"` : `<path d="M${cx},${cy} L${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} Z"`;
    paths += `${p} fill="${i < n ? '#ffab00' : '#fff'}" stroke="#333" stroke-width="2"/>`;
  }
  return `<svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="circle cut into ${d} equal parts">${paths}</svg>`;
}

export default {
  id: 'fractions',
  name: 'Fractions',
  emoji: '🍕',
  color: '#e83e8c',
  blurb: 'Parts of a whole — pizzas, sharing, and adding fractions.',
  generate(level) {
    switch (level) {
      case 1: {
        const d = rand(2, 8), n = rand(1, d - 1);
        return q({ prompt: 'What fraction of the pizza is <b>yellow</b>?', visual: pie(n, d), answer: frac(n, d), answerType: 'fraction-exact', hint: 'Count the yellow slices, then count ALL the slices.', steps: [`Count all the equal slices: ${d}. That's the bottom number.`, `Count the yellow slices: ${n}. That's the top number.`, `So the answer is <b>${frac(n, d)}</b>.`], mc: choices(frac(n, d), [frac(d - n, d), frac(n, d + 1), frac(d, n), frac(n + 1, d)].filter((x) => !x.endsWith('/0'))) });
      }
      case 2: {
        const [name, d] = pick([['half', 2], ['quarter', 4], ['third', 3]]);
        const n = d * rand(2, 12);
        return q({ prompt: `What is one ${name} of ${n}?`, answer: n / d, hint: `Split ${n} into ${d} equal groups.`, steps: [`One ${name} means 1 of ${d} equal parts.`, `${n} ÷ ${d} = <b>${n / d}</b>.`], mc: choices(n / d, [n / d + 1, n - d, n / 2, d]) });
      }
      case 3: {
        const a = rand(2, 9); let b = rand(2, 9); while (b === a) b = rand(2, 9);
        const big = Math.min(a, b);
        return q({ prompt: `Which is <b>bigger</b>: ${html(1, a)} or ${html(1, b)}?`, answer: frac(1, big), answerType: 'fraction-exact', hint: 'Would you rather have 1 slice of a pizza cut into 2, or 1 slice of a pizza cut into 8?', steps: [`Both have 1 slice on top, so compare the slice sizes.`, `Cutting into MORE pieces makes each piece SMALLER.`, `${Math.min(a, b)} pieces is fewer than ${Math.max(a, b)}, so <b>${frac(1, big)}</b> is bigger.`], mc: shuffle([frac(1, a), frac(1, b)]) });
      }
      case 4: {
        const d = rand(3, 12), a = rand(1, d - 2), b = rand(1, d - a - 1);
        return q({ prompt: `${html(a, d)} + ${html(b, d)} = ?`, answer: frac(a + b, d), answerType: 'fraction', hint: 'The slices are the same size, so just count how many slices you have.', steps: [`Both fractions have ${d} on the bottom — same-size slices!`, `Add the tops: ${a} + ${b} = ${a + b}.`, `Keep the bottom: <b>${frac(a + b, d)}</b>.`, `(Don't add the bottoms — the slices didn't change size.)`], mc: choices(frac(a + b, d), [frac(a + b, d + d), frac(a + b + 1, d), frac(a * b, d)]) });
      }
      case 5: {
        const d = rand(2, 10), n = rand(1, d - 1), k = rand(2, 10), total = d * k;
        return q({ prompt: `What is ${html(n, d)} of ${total}?`, answer: n * k, hint: `First find ${html(1, d)} of ${total}.`, steps: [`First find 1/${d} of ${total}: ${total} ÷ ${d} = ${k}.`, `We want ${n} of those parts: ${n} × ${k} = <b>${n * k}</b>.`], mc: choices(n * k, [k, n * k + n, total - n * k, n + k]) });
      }
      case 6: {
        const d = rand(2, 6), n = rand(1, d - 1), m = rand(2, 6);
        return q({ prompt: `${html(n, d)} = <sup>?</sup>⁄<sub>${d * m}</sub> &nbsp; What number goes on top?`, answer: n * m, hint: `What did ${d} get multiplied by to make ${d * m}?`, steps: [`${d} × ${m} = ${d * m}, so the bottom was multiplied by ${m}.`, `Do the same to the top: ${n} × ${m} = <b>${n * m}</b>.`, `${frac(n, d)} = ${frac(n * m, d * m)} — same amount, just cut into smaller slices.`], mc: null });
      }
      case 7: {
        const [n0, d0] = simp(...(() => { let a, b; do { b = rand(3, 12); a = rand(1, b - 1); } while (gcd(a, b) !== 1); return [a, b]; })());
        const m = rand(2, 6), n = n0 * m, d = d0 * m;
        return q({ prompt: `Simplify ${html(n, d)} as much as you can.`, answer: frac(n0, d0), answerType: 'fraction-exact', hint: 'Find the biggest number that divides both the top and the bottom.', steps: [`Find the biggest number that divides both ${n} and ${d}: it's ${m}.`, `${n} ÷ ${m} = ${n0} and ${d} ÷ ${m} = ${d0}.`, `So ${frac(n, d)} = <b>${frac(n0, d0)}</b>.`], mc: null });
      }
      case 8: {
        const [a, b] = pick([[2, 4], [2, 3], [3, 6], [2, 6], [4, 8], [3, 4], [2, 5], [5, 10]]);
        const L = lcm(a, b), na = rand(1, a - 1), nb = rand(1, b - 1);
        const top = na * (L / a) + nb * (L / b);
        const [sn, sd] = simp(top, L);
        return q({ prompt: `${html(na, a)} + ${html(nb, b)} = ?`, answer: show(sn, sd), answerType: 'fraction', hint: 'Make the bottoms the same first.', steps: [`The bottoms are different (${a} and ${b}), so make them match. Both go into ${L}.`, `${frac(na, a)} = ${frac(na * (L / a), L)} and ${frac(nb, b)} = ${frac(nb * (L / b), L)}.`, `Add the tops: ${na * (L / a)} + ${nb * (L / b)} = ${top}, giving ${frac(top, L)}.`, sd !== L || sn !== top ? `Simplify: <b>${show(sn, sd)}</b>.` : `Answer: <b>${show(sn, sd)}</b>.`], mc: null });
      }
      case 9: {
        const d = rand(2, 9), w = rand(1, 5), r = rand(1, d - 1), n = w * d + r;
        const ans = `${w} ${frac(r, d)}`;
        return q({ prompt: `Write ${html(n, d)} as a <b>mixed number</b>.`, answer: ans, answerType: 'text', hint: `How many whole ${d}s fit into ${n}?`, steps: [`${n} ÷ ${d} = ${w} remainder ${r}.`, `So ${w} whole pizzas, plus ${r} slices out of ${d}.`, `${frac(n, d)} = <b>${ans}</b>.`], mc: choices(ans, [`${w + 1} ${frac(r, d)}`, `${w} ${frac(d - r, d)}`, `${r} ${frac(w, d)}`, `${w} ${frac(r, n)}`]) });
      }
      default: {
        const a = rand(1, 5), b = rand(a + 1, 9), c = rand(1, 5), d = rand(c + 1, 9);
        const [sn, sd] = simp(a * c, b * d);
        return q({ prompt: `${html(a, b)} × ${html(c, d)} = ?`, answer: show(sn, sd), answerType: 'fraction', hint: 'Multiply top × top and bottom × bottom.', steps: [`Multiplying fractions is easy: top × top, bottom × bottom.`, `${a} × ${c} = ${a * c} and ${b} × ${d} = ${b * d}, giving ${frac(a * c, b * d)}.`, sn !== a * c ? `Simplify (divide both by ${gcd(a * c, b * d)}): <b>${show(sn, sd)}</b>.` : `It's already as simple as it gets: <b>${show(sn, sd)}</b>.`], mc: null });
      }
    }
  },
  lesson: {
    slides: [
      { title: 'What is a fraction?', html: `<p>A fraction is <b>part of a whole</b>.</p><p class="big">${pie(3, 4)}</p><p>3 out of 4 equal slices → <b>3/4</b>. The bottom says how many slices in total, the top says how many we have.</p>` },
      { title: 'More slices = smaller slices', html: `<p>1/2 of a pizza is bigger than 1/8 of a pizza!</p><p>${pie(1, 2)} ${pie(1, 8)}</p>` },
      { title: 'Adding fractions', html: `<p>2/7 + 3/7 = 5/7. The slices are the same size, so just count them. <b>Don't</b> add the bottoms!</p>` },
      { title: 'Same amount, different look', html: `<p>1/2 = 2/4 = 4/8. Multiply (or divide) top and bottom by the same number and the fraction stays the same size.</p>` },
    ],
  },
};
