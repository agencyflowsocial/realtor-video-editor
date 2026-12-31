import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, retime, checkKeep } from '../cut.mjs';
import { group } from '../captions.mjs';
import { cleanWords, slugify } from '../lib.mjs';

const W = (text, start, end) => ({ text, start, end });
const sound = (secs, loud) => Array.from({ length: secs * 100 }, (_, i) => loud.some(([a, b]) => i / 100 >= a && i / 100 < b) ? -18 : -80);

test('a short dip inside the first word is not treated as its start', () => {
  const env = sound(3, [[0, 0.32], [0.38, 1.2]]);   // speech from 0.00, the transcript says 0.34
  const [s] = plan({ words: [W('Most', 0.34, 0.6), W('buyers', 0.6, 1.2)], keep: [[0, 1]], env, duration: 3, fps: 30 });
  assert.equal(s.start, 0); assert.ok(s.end >= 1.2 && s.end < 1.4);
});
test('a long soft "s" inside the first word is kept', () => {
  const env = sound(3, [[0, 0.22], [0.4, 1.2]]).map((v, i) => i >= 22 && i < 40 ? -34 : v);
  assert.equal(plan({ words: [W('Most', 0.34, 0.6), W('buyers', 0.6, 1.2)], keep: [[0, 1]], env, duration: 3, fps: 30 })[0].start, 0);
});
test('a noisy room still gets clean edges', () => {
  const env = sound(5, [[1, 2]]).map(v => v < -40 ? -42 : v), [s] = plan({ words: [W('Hello', 1.1, 1.9)], keep: [[0, 0]], env, duration: 5, fps: 30 });
  assert.ok(s.start > 0.9 && s.start <= 1 && s.end >= 2 && s.end < 2.15, JSON.stringify(s));
});
test('long pauses are cut, unless the person moves', () => {
  const words = [W('One.', 0.5, 1), W('Two.', 3, 3.5)], env = sound(5, [[0.5, 1], [3, 3.5]]), base = { words, keep: [[0, 1]], env, duration: 5, fps: 30 };
  assert.equal(plan(base).length, 2);
  assert.equal(plan({ ...base, moves: () => 50 }).length, 1);
  assert.equal(plan({ ...base, tighten: false }).length, 1);
});
test('a removed word next to a kept one does not leak in', () => {
  const words = [W('um', 0.5, 0.9), W('hello', 1, 1.5)], env = sound(3, [[0.5, 1.5]]);
  assert.ok(plan({ words, keep: [[1, 1]], env, duration: 3, fps: 30 })[0].start >= 0.86);
});
test('word times follow the cuts and stay in order', () => {
  const r = retime([W('a', 1, 1.5), W('x', 2, 3), W('b', 5, 5.5)], [{ start: 0.9, end: 1.6, from: 0, to: 0 }, { start: 4.9, end: 5.6, from: 2, to: 2 }]);
  assert.deepEqual(r.words.map(w => [w.text, w.start]), [['a', 0.1], ['b', 0.8]]); assert.equal(r.duration, 1.4);
});
test('bad ranges give a clear message', () => { assert.throws(() => checkKeep([[0, 9]], 5), /Words go from 0 to 4/); assert.throws(() => checkKeep([], 5)); });
test('captions fit the line, keep every word and avoid weak endings', () => {
  const text = 'They look at the price, and forget about the monthly payment. Send me a message and I will run them for you.'.split(' ');
  const g = group(text.map((t, i) => W(t, i * 0.3, i * 0.3 + 0.28)));
  assert.equal(g.flatMap(x => x.words).length, text.length);
  for (const x of g) { assert.ok(x.words.map(w => w.text).join(' ').length <= 24); assert.ok(x.words.length > 1); assert.ok(x.end > x.start); }
  assert.ok(!g.some(x => /\b(the|a|and)$/.test(x.words.map(w => w.text).join(' '))));
});
test('split numbers are joined and names are safe', () => {
  assert.deepEqual(cleanWords([{ text: ' $1,', timestamp: [0, 0.2] }, { text: '600', timestamp: [0.2, 0.5] }, { text: ' ok', timestamp: [0.6, null] }]).map(w => w.text), ['$1,600', 'ok']);
  assert.equal(slugify('/a/My Clip (2).MOV'), 'my-clip-2');
});
