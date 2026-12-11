import { rand, pick, fmt, choices, q, isPrime, factorsOf, primeFactors, gcd, lcm, shuffle } from '../util.js';

function primeCheckQ(max) {
  const n = Math.random() < 0.5 ? pick(Array.from({ length: max }, (_, i) => i + 2).filter(isPrime)) : rand(4, max);
  const prime = isPrime(n);
  let steps;
  if (prime) {
    const tried = [];
    for (let d = 2; d * d <= n; d++) tried.push(d);
    steps = [`A prime number has exactly two factors: 1 and itself.`, tried.length ? `Try dividing ${n} by ${tried.join(', ')} — none of them go in evenly.` : `${n} is so small, nothing between 1 and ${n} divides it.`, `(We only need to test up to the number whose square is bigger than ${n}.)`, `So <b>yes</b>, ${n} is prime!`];
  } else {
    const d = factorsOf(n)[1];
    steps = [`A prime number has exactly two factors: 1 and itself.`, `But ${n} ÷ ${d} = ${n / d}, so ${d} is also a factor.`, `${n} = ${d} × ${n / d}, so <b>no</b>, ${n} is not prime.`];
  }
  return q({ prompt: `Is <b>${n}</b> a prime number?`, answer: prime ? 'Yes' : 'No', answerType: 'text', hint: `Can you split ${n} into equal groups (other than 1 group or ${n} groups of 1)?`, steps, mc: ['Yes', 'No'] });
}

export default {
  id: 'primes',
  name: 'Primes & Factors',
  emoji: '🔑',
  color: '#00b8d9',
  blurb: 'The building blocks of all numbers — primes, factors, GCF and LCM.',
  generate(level) {
    if (level === 1) {
      const n = rand(1, 99);
      return q({ prompt: `Is <b>${n}</b> odd or even?`, answer: n % 2 ? 'Odd' : 'Even', answerType: 'text', hint: 'Look only at the last digit.', steps: [`Only the ones digit matters: it's ${n % 10}.`, `Even numbers end in 0, 2, 4, 6 or 8.`, `${n % 10} ${n % 2 ? 'is not' : 'is'} one of those, so ${n} is <b>${n % 2 ? 'odd' : 'even'}</b>.`], mc: ['Odd', 'Even'] });
    }
    if (level === 2) return primeCheckQ(20);
    if (level === 4) return primeCheckQ(50);
    if (level === 8) return primeCheckQ(120);
    if (level === 3) {
      const n = pick([12, 18, 20, 24, 30, 36, 16, 28]);
      const fs = factorsOf(n).filter((f) => f > 1 && f < n);
      const right = pick(fs);
      const wrong = shuffle(Array.from({ length: n }, (_, i) => i + 2).filter((x) => n % x && x < n)).slice(0, 3);
      return q({ prompt: `Which of these is a <b>factor</b> of ${n}?`, answer: right, hint: 'A factor divides in with nothing left over.', steps: [`A factor of ${n} divides into ${n} exactly.`, `${n} ÷ ${right} = ${n / right} with nothing left over ✓`, `All factors of ${n}: ${factorsOf(n).join(', ')}.`, `So the answer is <b>${right}</b>.`], mc: choices(right, wrong) });
    }
    if (level === 5) {
      const n = pick([12, 18, 20, 24, 28, 30, 36, 40, 42, 45, 48, 50, 60, 72]);
      const pf = primeFactors(n);
      const ans = pf.join(' × ');
      const fakeA = [...pf.slice(0, -1), pf[pf.length - 1] + 1].join(' × ');
      const fakeB = factorsOf(n).filter((x) => x > 1 && x < n).slice(0, 2).join(' × ');
      const fakeC = [2, ...pf].join(' × ');
      const steps = [`Prime factorization means writing ${n} as a product of <b>only primes</b>.`];
      let cur = n;
      for (const p of pf) { steps.push(`${cur} ÷ ${p} = ${cur / p}`); cur /= p; }
      steps.push(`So ${n} = <b>${ans}</b>.`);
      return q({ prompt: `Which is the <b>prime factorization</b> of ${n}?`, answer: ans, answerType: 'text', hint: 'Keep dividing by the smallest prime you can (2, then 3, then 5…).', steps, mc: choices(ans, [fakeA, fakeB, fakeC, `1 × ${n}`]) });
    }
    if (level === 6 || level === 7) {
      const g = rand(2, 9), a = g * rand(2, 7), b = g * rand(2, 7);
      if (a === b) return this.generate(level);
      if (level === 6) {
        const ans = gcd(a, b);
        return q({ prompt: `What is the <b>greatest common factor</b> of ${a} and ${b}?`, answer: ans, hint: 'List the factors of both numbers. Which is the biggest one they share?', steps: [`Factors of ${a}: ${factorsOf(a).join(', ')}`, `Factors of ${b}: ${factorsOf(b).join(', ')}`, `Shared factors: ${factorsOf(a).filter((x) => b % x === 0).join(', ')}`, `The biggest shared one is <b>${ans}</b>.`], mc: null });
      }
      const x = rand(2, 12), y = rand(2, 12);
      if (x === y) return this.generate(level);
      const ans = lcm(x, y);
      const mx = Array.from({ length: ans / x }, (_, i) => x * (i + 1));
      const my = Array.from({ length: ans / y }, (_, i) => y * (i + 1));
      return q({ prompt: `What is the <b>smallest number</b> that both ${x} and ${y} divide into? <small>(least common multiple)</small>`, answer: ans, hint: `Count by ${Math.max(x, y)}s and check which one ${Math.min(x, y)} also divides.`, steps: [`Multiples of ${x}: ${mx.join(', ')}`, `Multiples of ${y}: ${my.join(', ')}`, `The first number in both lists is <b>${ans}</b>.`], mc: choices(ans, [x * y, ans + x, ans + y, ans * 2].filter((v) => v !== ans)) });
    }
    if (level === 9) {
      const n = pick([12, 16, 18, 20, 24, 30, 36, 48, 60, 64, 72, 100]);
      const fs = factorsOf(n);
      const pairs = fs.filter((f) => f * f <= n).map((f) => `${f} × ${n / f}`);
      return q({ prompt: `How many <b>factors</b> does ${n} have?`, answer: fs.length, hint: 'Find factor pairs that multiply to make the number.', steps: [`Find pairs that multiply to ${n}: ${pairs.join(', ')}.`, `List them all: ${fs.join(', ')}.`, `Count them: <b>${fs.length}</b> factors.` + (Number.isInteger(Math.sqrt(n)) ? ` (${n} is a square number, so ${Math.sqrt(n)} pairs with itself and only counts once!)` : '')], mc: null });
    }
    // level 10: next prime
    const n = rand(20, 150);
    let p = n + 1; while (!isPrime(p)) p++;
    const checked = []; for (let k = n + 1; k < p; k++) checked.push(`${k} = ${factorsOf(k)[1]} × ${k / factorsOf(k)[1]}`);
    return q({ prompt: `What is the first <b>prime number</b> bigger than ${n}?`, answer: p, hint: `Check ${n + 1}, ${n + 2}, … one by one. Is each one divisible by 2, 3, 5 or 7?`, steps: [...(checked.length ? [`Not prime: ${checked.join('; ')}.`] : []), `${p} can't be divided by any smaller number except 1, so <b>${p}</b> is prime.`], mc: null });
  },
  lesson: {
    slides: [
      { title: 'Factors', html: `<p>A <b>factor</b> of 12 is a number that divides 12 exactly.</p><p>12 = 1×12 = 2×6 = 3×4, so the factors are 1, 2, 3, 4, 6, 12.</p>` },
      { title: 'Prime numbers', html: `<p>A <b>prime</b> has exactly two factors: 1 and itself.</p><p class="big">2, 3, 5, 7, 11, 13, 17, 19, 23, 29…</p><p>1 is <b>not</b> prime (it only has one factor). 2 is the only even prime!</p>` },
      { title: 'Building blocks', html: `<p>Every number is built by multiplying primes together:</p><p>60 = 2 × 2 × 3 × 5</p><p>Primes are like the atoms of numbers! ⚛️</p>` },
      { title: 'Shared factors and multiples', html: `<p><b>Greatest common factor</b> of 12 and 18: the biggest number that divides both → 6.</p><p><b>Least common multiple</b> of 4 and 6: the smallest number both divide into → 12.</p>` },
    ],
  },
};
