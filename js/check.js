// Answer checking. Pure functions so they can be unit-tested in Node.
const clean = (s) => String(s).trim().toLowerCase()
  .replace(/[−–—]/g, '-')     // unicode minus signs
  .replace(/[⁄∕]/g, '/')      // fraction slashes
  .replace(/,/g, '')          // thousands separators
  .replace(/\s+/g, ' ');

function fracValue(s) {
  const m = clean(s).match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (m) return Number(m[2]) === 0 ? NaN : Number(m[1]) / Number(m[2]);
  const n = Number(clean(s).replace(/\s/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

export function isCorrect(question, input) {
  if (input === undefined || input === null || clean(input) === '') return false;
  const given = clean(input);
  const want = clean(question.answer);
  if ([want, ...question.accept.map(clean)].includes(given)) return true;
  switch (question.answerType) {
    case 'number': {
      const a = Number(given.replace(/\s/g, '')), b = Number(want.replace(/\s/g, ''));
      return Number.isFinite(a) && Math.abs(a - b) < 1e-9;
    }
    case 'fraction': {
      const a = fracValue(given), b = fracValue(want);
      return Number.isFinite(a) && Math.abs(a - b) < 1e-9;
    }
    case 'fraction-exact':
      return given.replace(/\s/g, '') === want.replace(/\s/g, '');
    case 'remainder':
      return given.replace(/\s|rem(ainder)?|r/g, 'r').replace(/r+/g, 'r') === want.replace(/\s|r/g, 'r').replace(/r+/g, 'r');
    default:
      return given.replace(/\s/g, '') === want.replace(/\s/g, '');
  }
}
