import { rand, pick, fmt, choices, isMC, q } from '../util.js';

const box = '<span class="box">?</span>';

export default {
  id: 'puzzles',
  name: 'Mystery Numbers',
  emoji: '🕵️',
  color: '#00875a',
  blurb: 'Find the missing number — the first steps into algebra!',
  generate(level) {
    let prompt, ans, steps, hint;
    switch (level) {
      case 1: { const a = rand(1, 9); ans = rand(1, 9); prompt = `${box} + ${a} = ${ans + a}`; steps = [`What plus ${a} makes ${ans + a}?`, `Undo the + ${a} by taking it away: ${ans + a} − ${a} = <b>${ans}</b>.`]; hint = `Count up from ${a} to ${ans + a}.`; break; }
      case 2: { const a = rand(2, 20); ans = rand(a + 1, 40); prompt = `${box} − ${a} = ${ans - a}`; steps = [`Something minus ${a} leaves ${ans - a}.`, `Undo the − ${a} by adding it back: ${ans - a} + ${a} = <b>${ans}</b>.`]; hint = 'Adding undoes taking away.'; break; }
      case 3: { const a = rand(2, 12); ans = rand(2, 12); prompt = `${a} × ${box} = ${a * ans}`; steps = [`${a} times what makes ${a * ans}?`, `Undo × with ÷: ${a * ans} ÷ ${a} = <b>${ans}</b>.`]; hint = `Use your ${a} times table.`; break; }
      case 4: { const a = rand(2, 10), r = rand(2, 12); ans = a * r; prompt = `${box} ÷ ${a} = ${r}`; steps = [`Something split into ${a} groups gives ${r} in each.`, `Undo ÷ with ×: ${r} × ${a} = <b>${ans}</b>.`]; hint = 'Multiplying undoes dividing.'; break; }
      case 5: case 8: {
        const m = rand(2, level === 5 ? 5 : 9), c = rand(1, level === 5 ? 10 : 30); ans = rand(2, level === 5 ? 10 : 15);
        const plus = level === 5 || Math.random() < 0.5;
        const total = plus ? m * ans + c : m * ans - c;
        prompt = `${m} × ${box} ${plus ? '+' : '−'} ${c} = ${total}`;
        steps = [`Work backwards! Undo the last thing first.`, plus ? `Undo + ${c}: ${total} − ${c} = ${m * ans}.` : `Undo − ${c}: ${total} + ${c} = ${m * ans}.`, `Now ${m} × ${box} = ${m * ans}. Undo × ${m}: ${m * ans} ÷ ${m} = <b>${ans}</b>.`, `Check: ${m} × ${ans} ${plus ? '+' : '−'} ${c} = ${total} ✓`];
        hint = 'Work backwards: undo the + or − first, then the ×.';
        break;
      }
      case 6: {
        const a = rand(2, 20), b = rand(2, 9), c = rand(2, 9);
        ans = a + b * c; prompt = `${a} + ${b} × ${c} = ?`;
        steps = [`Order rule: <b>multiply and divide before adding and subtracting</b>.`, `First: ${b} × ${c} = ${b * c}.`, `Then: ${a} + ${b * c} = <b>${ans}</b>.`, `(If you added first you'd get ${(a + b) * c} — a common trap!)`];
        hint = 'Careful! Which do you do first: the + or the ×?';
        return q({ prompt, answer: ans, steps, hint, mc: isMC(level) ? choices(ans, [(a + b) * c, ans + 1, a * b + c]) : null });
      }
      case 7: {
        const a = rand(5, 15), b = rand(1, a - 1), c = rand(1, 8), d = rand(1, 8);
        ans = (a - b) * (c + d); prompt = `(${a} − ${b}) × (${c} + ${d}) = ?`;
        steps = [`Brackets first!`, `${a} − ${b} = ${a - b} and ${c} + ${d} = ${c + d}.`, `${a - b} × ${c + d} = <b>${ans}</b>.`];
        hint = 'Do what is inside the brackets first.';
        break;
      }
      case 9: {
        ans = rand(3, 25); const m = pick([2, 3]), c = rand(2, 15), total = ans * m + c;
        const word = m === 2 ? 'double it' : 'triple it';
        prompt = `I'm thinking of a number. I ${word}, then add ${c}, and get ${total}. What's my number?`;
        steps = [`Work backwards from ${total}.`, `Undo "add ${c}": ${total} − ${c} = ${total - c}.`, `Undo "${word}": ${total - c} ÷ ${m} = <b>${ans}</b>.`, `Check: ${ans} × ${m} + ${c} = ${total} ✓`];
        hint = 'Start at the end and undo each step in reverse order.';
        break;
      }
      default: {
        const a = rand(5, 30), b = rand(1, a - 1);
        ans = a; prompt = `Two numbers add up to ${a + b}. Their difference is ${a - b}. What is the <b>bigger</b> number?`;
        steps = [`Trick: (sum + difference) ÷ 2 gives the bigger one.`, `(${a + b} + ${a - b}) ÷ 2 = ${2 * a} ÷ 2 = <b>${a}</b>.`, `The smaller one is ${a + b} − ${a} = ${b}. Check: ${a} − ${b} = ${a - b} ✓`];
        hint = 'Guess and check works! Or: what happens if you add the sum and the difference?';
      }
    }
    return q({ prompt, answer: ans, steps, hint, mc: isMC(level) ? choices(ans, [ans + 1, ans - 1, ans * 2, ans + 2]) : null });
  },
  lesson: {
    slides: [
      { title: 'The mystery box', html: `<p>${box} + 3 = 8. What's in the box?</p><p>Think: what plus 3 makes 8? It's <b>5</b>!</p><p>Grown-ups write the box as a letter: <i>x</i> + 3 = 8. That's called <b>algebra</b>.</p>` },
      { title: 'Undo it!', html: `<p>Every operation has an opposite:</p><p>+ ↔ − &nbsp;&nbsp; × ↔ ÷</p><p>To find ${box} in ${box} × 4 = 20, undo the × 4 with ÷ 4: 20 ÷ 4 = <b>5</b>.</p>` },
      { title: 'Work backwards', html: `<p>2 × ${box} + 3 = 11</p><p>Undo the last step first: 11 − 3 = 8. Then undo × 2: 8 ÷ 2 = <b>4</b>.</p>` },
      { title: 'Order of operations', html: `<p>2 + 3 × 4 = ? Multiply first! 3 × 4 = 12, then 2 + 12 = <b>14</b> (not 20).</p><p>Brackets go before everything: (2 + 3) × 4 = 20.</p>` },
    ],
  },
};
