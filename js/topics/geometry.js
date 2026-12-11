import { rand, pick, fmt, choices, isMC, q } from '../util.js';

function rect(w, h, unit = 'cm', grid = false) {
  const s = Math.min(200 / w, 120 / h, 28);
  const W = w * s, H = h * s;
  let lines = '';
  if (grid) {
    for (let i = 1; i < w; i++) lines += `<line x1="${20 + i * s}" y1="20" x2="${20 + i * s}" y2="${20 + H}" stroke="#ccc"/>`;
    for (let j = 1; j < h; j++) lines += `<line x1="20" y1="${20 + j * s}" x2="${20 + W}" y2="${20 + j * s}" stroke="#ccc"/>`;
  }
  return `<svg viewBox="0 0 ${W + 80} ${H + 50}" width="${W + 80}" height="${H + 50}" role="img" aria-label="rectangle ${w} by ${h}"><rect x="20" y="20" width="${W}" height="${H}" fill="#e3f2ff" stroke="#1f6feb" stroke-width="3"/>${lines}<text x="${20 + W / 2}" y="${H + 42}" text-anchor="middle" font-size="16">${w} ${unit}</text><text x="${W + 28}" y="${20 + H / 2}" font-size="16">${h} ${unit}</text></svg>`;
}

const SHAPES = [['triangle', 3], ['square', 4], ['pentagon', 5], ['hexagon', 6], ['heptagon', 7], ['octagon', 8], ['decagon', 10]];
const SOLIDS = [['cube', 6, 12, 8], ['square-based pyramid', 5, 8, 5], ['triangular prism', 5, 9, 6], ['tetrahedron (triangle pyramid)', 4, 6, 4]];

export default {
  id: 'geometry',
  name: 'Shapes & Geometry',
  emoji: '📐',
  color: '#6554c0',
  blurb: 'Sides, perimeter, area and angles.',
  generate(level) {
    switch (level) {
      case 1: {
        const [name, n] = pick(SHAPES.slice(0, 6));
        return q({ prompt: `How many sides does a <b>${name}</b> have?`, answer: n, hint: 'The start of the name is a clue! (tri = 3, penta = 5, hexa = 6, octa = 8)', steps: [`Name clues: tri = 3, quad = 4, penta = 5, hexa = 6, hepta = 7, octa = 8.`, `A ${name} has <b>${n}</b> sides.`], mc: choices(n, [n + 1, n - 1, n + 2]) });
      }
      case 2: {
        const s = rand(2, 12);
        return q({ prompt: `A square has sides of ${s} cm. What is its <b>perimeter</b> (the distance all the way around)?`, visual: rect(s, s), answer: s * 4, hint: 'A square has 4 equal sides.', steps: [`Perimeter = add up all the sides.`, `A square has 4 sides of ${s} cm: ${s} + ${s} + ${s} + ${s}.`, `That's 4 × ${s} = <b>${s * 4} cm</b>.`], mc: isMC(level) ? choices(s * 4, [s * s, s * 2, s * 4 + 4]) : null });
      }
      case 3: case 4: {
        const w = rand(2, level === 3 ? 12 : 9), h = rand(2, level === 3 ? 9 : 7);
        if (level === 3) return q({ prompt: `What is the <b>perimeter</b> of this rectangle?`, visual: rect(w, h), answer: 2 * (w + h), hint: 'Walk all the way around: there are two long sides and two short sides.', steps: [`Perimeter = all four sides added up.`, `${w} + ${h} + ${w} + ${h} = <b>${2 * (w + h)} cm</b>.`, `Shortcut: 2 × (${w} + ${h}) = ${2 * (w + h)}.`], mc: isMC(level) ? choices(2 * (w + h), [w * h, w + h, 2 * w + h]) : null });
        return q({ prompt: `How many little squares fit inside? (The <b>area</b>)`, visual: rect(w, h, 'cm', true), answer: w * h, hint: 'Count the squares in one row, then count how many rows.', steps: [`Each row has ${w} squares.`, `There are ${h} rows.`, `${h} rows × ${w} squares = <b>${w * h} square cm</b>.`], mc: isMC(level) ? choices(w * h, [2 * (w + h), w * h + w, w + h]) : null });
      }
      case 5: case 7: {
        const a = rand(20, 100), b = rand(20, 170 - a), c = 180 - a - b;
        return q({ prompt: `A triangle has angles of ${a}° and ${b}°. What is the <b>third angle</b>?`, answer: c, hint: 'The three angles in any triangle always add up to the same number…', steps: [`The angles inside <b>every</b> triangle add up to 180°.`, `${a} + ${b} = ${a + b}.`, `180 − ${a + b} = <b>${c}°</b>.`], mc: isMC(level) ? choices(c, [360 - a - b, c + 10, 90, c - 10]) : null });
      }
      case 6: {
        const s = rand(2, 15);
        return q({ prompt: `A square has a perimeter of ${s * 4} cm. What is its <b>area</b>?`, answer: s * s, hint: 'First find how long one side is.', steps: [`4 equal sides make ${s * 4} cm, so one side is ${s * 4} ÷ 4 = ${s} cm.`, `Area = side × side = ${s} × ${s} = <b>${s * s} square cm</b>.`], mc: null });
      }
      case 8: {
        const b = 2 * rand(2, 10), h = rand(2, 12);
        return q({ prompt: `A triangle has a base of ${b} cm and a height of ${h} cm. What is its <b>area</b>?`, answer: (b * h) / 2, hint: 'A triangle is exactly half of a rectangle.', steps: [`A triangle is half of a rectangle with the same base and height.`, `Rectangle: ${b} × ${h} = ${b * h}.`, `Half of that: ${b * h} ÷ 2 = <b>${(b * h) / 2} square cm</b>.`], mc: null });
      }
      case 9: {
        const [name, faces, edges, verts] = pick(SOLIDS);
        const [what, ans] = pick([['faces', faces], ['edges', edges], ['corners (vertices)', verts]]);
        return q({ prompt: `How many <b>${what}</b> does a <b>${name}</b> have?`, answer: ans, hint: 'Imagine holding it and counting. Faces are flat sides, edges are where two faces meet, corners are pointy bits.', steps: [`A ${name} has ${faces} faces, ${edges} edges and ${verts} corners.`, `Cool check (Euler's formula): faces + corners − edges = ${faces} + ${verts} − ${edges} = 2. Always 2!`, `So the answer is <b>${ans}</b>.`], mc: choices(ans, [faces, edges, verts, ans + 2, ans - 1]) });
      }
      default: {
        const [name, n] = pick(SHAPES.slice(1));
        const ans = (n - 2) * 180;
        return q({ prompt: `What do all the inside angles of a <b>${name}</b> add up to?`, answer: ans, hint: 'Split the shape into triangles from one corner. Each triangle has 180°.', steps: [`From one corner, draw lines to the other corners. A ${n}-sided shape splits into ${n - 2} triangles.`, `Each triangle has 180°.`, `${n - 2} × 180 = <b>${fmt(ans)}°</b>.`], mc: isMC(level) ? choices(ans, [n * 180, ans + 180, 360, ans - 180]) : null });
      }
    }
  },
  lesson: {
    slides: [
      { title: 'Shapes and sides', html: `<p>Triangle 🔺 3 sides · Square ⬜ 4 · Pentagon ⬠ 5 · Hexagon ⬡ 6 · Octagon 🛑 8</p><p>Honeycombs are made of hexagons! 🐝</p>` },
      { title: 'Perimeter', html: `<p><b>Perimeter</b> is the distance all the way around a shape — like walking around a fence.</p>${rect(5, 3)}<p>5 + 3 + 5 + 3 = 16 cm</p>` },
      { title: 'Area', html: `<p><b>Area</b> is how much space is inside — count the squares!</p>${rect(5, 3, 'cm', true)}<p>3 rows of 5 = 15 square cm</p>` },
      { title: 'Triangle angles', html: `<p>Tear the 3 corners off any paper triangle and put them together — they always make a straight line: <b>180°</b>!</p>` },
    ],
  },
};
