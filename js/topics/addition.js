import { rand, pick, fmt, choices, isMC, q, columnAddSteps } from '../util.js';

const RANGES = {
  1: [[1, 9], [1, 9]],
  2: [[10, 99], [1, 9]],
  3: [[10, 99], [10, 99]],
  4: [[100, 999], [10, 99]],
  5: [[10, 999], [100, 999]],
  6: [[1000, 9999], [100, 999]],
  8: [[1000, 9999], [1000, 9999]],
  9: [[10000, 99999], [1000, 9999]],
};

// A number just below a round number (99, 998, 1999) → offer the "round and fix" trick.
function nearRound(n) {
  for (const r of [10, 100, 1000, 10000]) {
    if (n < r && r - n <= 2 && n >= 8) return r;
  }
  return null;
}

function decimalQ(level) {
  // Work in hundredths to avoid floating point trouble.
  const a = rand(100, 1999), b = rand(10, 999);
  const ans = a + b;
  const s = (x) => (x / 100).toFixed(2);
  return q({
    prompt: `${s(a)} + ${s(b)} = ?`,
    answer: s(ans),
    answerType: 'number',
    hint: 'Line up the decimal points, then add like normal numbers.',
    steps: [
      `Line up the decimal points: ${s(a)} and ${s(b)}.`,
      `Pretend the dot isn't there: ${a} + ${b} = ${ans}.`,
      `Put the dot back two places from the right: <b>${s(ans)}</b>.`,
    ],
    mc: isMC(level) ? choices(s(ans), [s(ans + 100), s(ans - 10), s(ans + 1), s(ans + 10)]) : null,
  });
}

export default {
  id: 'addition',
  name: 'Addition',
  emoji: '➕',
  color: '#ff7a59',
  blurb: 'Putting numbers together — from 3 + 4 to giant 5-digit sums.',
  generate(level) {
    if (level >= 10) return decimalQ(level);
    let nums;
    if (level === 7) {
      nums = [rand(10, 999), rand(10, 999), rand(10, 99)];
    } else {
      const [[a1, a2], [b1, b2]] = RANGES[level] ?? RANGES[5];
      nums = [rand(a1, a2), rand(b1, b2)];
      // Sometimes make it a "52 + 999" style trick question.
      if (level >= 4 && Math.random() < 0.3) nums[1] = pick([99, 999, 98, 998, 9999].filter((x) => x <= b2 * 10));
    }
    const ans = nums.reduce((a, b) => a + b, 0);
    const steps = [];
    const trick = nums.length === 2 && nearRound(nums[1]);
    if (trick) {
      const diff = trick - nums[1];
      steps.push(`<b>Shortcut!</b> ${fmt(nums[1])} is just ${diff} less than ${fmt(trick)}.`);
      steps.push(`${fmt(nums[0])} + ${fmt(trick)} = ${fmt(nums[0] + trick)}.`);
      steps.push(`Now take away the extra ${diff}: ${fmt(nums[0] + trick)} − ${diff} = <b>${fmt(ans)}</b>.`);
      if (nums.some((n) => n >= 10)) steps.push('Or do it the column way:');
    }
    if (nums.every((n) => n < 10)) {
      steps.push(trick ? `Or count on from ${nums[0]}: ${Array.from({ length: nums[1] }, (_, i) => nums[0] + i + 1).join(', ')}.` : `Start at ${nums[0]} and count on ${nums[1]} more: ${Array.from({ length: nums[1] }, (_, i) => nums[0] + i + 1).join(', ')}.`);
    } else {
      steps.push(...columnAddSteps(nums));
    }
    steps.push(`So ${nums.map(fmt).join(' + ')} = <b>${fmt(ans)}</b>.`);
    return q({
      prompt: `${nums.map(fmt).join(' + ')} = ?`,
      answer: ans,
      hint: trick ? `Hint: ${fmt(nums[1])} is really close to ${fmt(trick)}…` : 'Start with the ones place and carry when you get 10 or more.',
      steps,
      mc: isMC(level) ? choices(ans, [ans + 10, ans - 10, ans + 1, ans - 1, ans + 100, ans - 100]) : null,
    });
  },
  lesson: {
    slides: [
      { title: 'What is adding?', html: `<p>Adding means <b>putting groups together</b>.</p><p class="big">🍎🍎🍎 + 🍎🍎 = 🍎🍎🍎🍎🍎</p><p>3 + 2 = 5</p>` },
      { title: 'Place value', html: `<p>In <b>352</b>, the 3 means 3 <b>hundreds</b>, the 5 means 5 <b>tens</b>, and the 2 means 2 <b>ones</b>.</p><p>When we add big numbers, we add ones with ones, tens with tens, hundreds with hundreds.</p>` },
      { title: 'Carrying', html: `<p>If a column adds up to 10 or more, we write the ones digit and <b>carry</b> the 1 to the next column.</p><pre>  1\n  47\n+ 38\n----\n  85</pre><p>7 + 8 = 15 → write 5, carry 1. Then 4 + 3 + 1 = 8.</p>` },
      { title: 'Super shortcut 🚀', html: `<p>What is <b>52 + 999</b>?</p><p>999 is just 1 less than 1000. So: 52 + 1000 = 1052, then take away 1 → <b>1051</b>!</p><p>Mathematicians love finding shortcuts like this.</p>` },
    ],
  },
};
