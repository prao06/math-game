// Topic registry. To add a topic: create a file in this folder that exports
// { id, name, emoji, color, blurb, generate(level 1-10), lesson: { slides } }
// and add it to the list below. Nothing else needs to change.
import addition from './addition.js';
import subtraction from './subtraction.js';
import multiplication from './multiplication.js';
import division from './division.js';
import sequences from './sequences.js';
import primes from './primes.js';
import powers from './powers.js';
import fractions from './fractions.js';
import geometry from './geometry.js';
import puzzles from './puzzles.js';

export const TOPICS = [addition, subtraction, multiplication, division, sequences, primes, powers, fractions, geometry, puzzles];
export const MAX_LEVEL = 10;
export const topicById = (id) => TOPICS.find((t) => t.id === id);
