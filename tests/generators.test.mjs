// Run: node tests/generators.test.mjs
// Generates thousands of questions per topic/level and checks they are well-formed and self-consistent.
import { TOPICS, MAX_LEVEL } from '../js/topics/index.js';
import { isCorrect } from '../js/check.js';

let failures = 0, count = 0, oracled = 0;
const fail = (t, l, msg, qn) => { failures++; if (failures < 40) console.error(`✗ ${t}@${l}: ${msg}\n   ${JSON.stringify(qn).slice(0, 300)}`); };
const strip = (h) => h.replace(/<[^>]+>/g, '');

for (const topic of TOPICS) {
  for (let level = 1; level <= MAX_LEVEL; level++) {
    for (let i = 0; i < 400; i++) {
      count++;
      let qn;
      try { qn = topic.generate(level); } catch (e) { fail(topic.id, level, 'threw ' + e.message, {}); continue; }
      const all = JSON.stringify(qn);
      if (/NaN|undefined|Infinity|\[object/.test(all)) fail(topic.id, level, 'bad value in output', qn);
      if (!qn.prompt || !qn.answer || !Array.isArray(qn.steps) || qn.steps.length < 1 || !qn.hint) fail(topic.id, level, 'missing field', qn);
      if (!isCorrect(qn, qn.answer)) fail(topic.id, level, 'answer does not pass its own checker', qn);
      if (qn.kind === 'mc') {
        if (!qn.choices.includes(qn.answer)) fail(topic.id, level, 'answer not in choices', qn);
        if (new Set(qn.choices).size !== qn.choices.length) fail(topic.id, level, 'duplicate choices', qn);
        if (qn.choices.length < 2) fail(topic.id, level, 'too few choices', qn);
        const wrongButAccepted = qn.choices.filter((c) => c !== qn.answer && isCorrect(qn, c));
        if (wrongButAccepted.length) fail(topic.id, level, 'a distractor is also correct: ' + wrongButAccepted, qn);
      }
      // Independent oracle: recompute pure-arithmetic prompts ourselves.
      const plain = strip(qn.prompt.replace(/<sup>(\d+)<\/sup>/g, '^$1')).replace(/\(.*?\)$/, '').replace(/,/g, '').trim();
      const m = plain.match(/^([\d.\s+−×÷()^-]+)=\s*\?$/);
      if (m && qn.answerType === 'number') {
        const expr = m[1].replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '**');
        const truth = Function(`return (${expr})`)();
        if (Math.abs(truth - Number(qn.answer.replace(/,/g, ''))) > 1e-9) fail(topic.id, level, `oracle says ${truth}`, qn);
        oracled++;
      }
      // The final step should state the answer (explanations must land on the right number).
      const ansPlain = qn.answer.replace(/,/g, '');
      const stepsPlain = strip(qn.steps.join(' ')).replace(/,/g, '');
      if (qn.answerType !== 'text' && !stepsPlain.includes(ansPlain)) fail(topic.id, level, 'answer never appears in the steps', qn);
    }
  }
}

// Checker unit tests
const mk = (answer, answerType = 'number') => ({ answer, answerType, accept: [] });
const cases = [
  [mk('1,051'), '1051', true], [mk('1,051'), '1 051', true], [mk('-7'), '−7', true], [mk('3.5'), '3.50', true],
  [mk('3/4', 'fraction'), '6/8', true], [mk('3/4', 'fraction'), '0.75', true], [mk('1', 'fraction'), '4/4', true],
  [mk('2/3', 'fraction-exact'), '4/6', false], [mk('2/3', 'fraction-exact'), '2 / 3', true],
  [mk('3 r 2', 'remainder'), '3r2', true], [mk('3 r 2', 'remainder'), '3 R 2', true], [mk('3 r 2', 'remainder'), '3 r 1', false],
  [mk('Yes', 'text'), 'yes', true], [mk('2 3/5', 'text'), '2  3/5', true], [mk('12'), '', false], [mk('12'), '13', false],
];
for (const [qn, input, want] of cases) { count++; if (isCorrect(qn, input) !== want) { failures++; console.error(`✗ checker: ${qn.answer} vs "${input}" expected ${want}`); } }

// Fibonacci oracle
const fibs = [1, 1]; while (fibs.length < 25) fibs.push(fibs.at(-1) + fibs.at(-2));
for (let i = 0; i < 500; i++) {
  const qn = TOPICS.find((t) => t.id === 'sequences').generate(10);
  const n = strip(qn.prompt).match(/the (\d+)\w\w Fibonacci/);
  if (n) { oracled++; if (Number(qn.answer.replace(/,/g, '')) !== fibs[Number(n[1]) - 1]) fail('sequences', 10, 'fib oracle', qn); }
}
console.log(`${count} checks (${oracled} independently recomputed), ${failures} failures`);
process.exit(failures ? 1 : 0);
