import assert from 'node:assert/strict';
import { createTitleSalute, TITLE_PAD_KEYS } from './titleSalute';

const sequence = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft',
  'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA', 'Enter'];
const matcher = createTitleSalute();
let now = 0;
const press = (code: string, delay = 100) => matcher.press(code, now += delay);
const run = (codes: string[]) => codes.map(code => press(code).complete);
assert.deepEqual(run(sequence), [...Array(10).fill(false), true]);
assert.deepEqual(run(sequence), [...Array(10).fill(false), true]);
assert.equal(press('Enter').complete, false);
assert.equal(run(['ArrowUp', ...sequence]).at(-1), true);
assert.equal(run([...sequence.slice(0, 5), 'Escape', ...sequence.slice(5)]).some(Boolean), false);
assert.equal(run(sequence.slice(0, -1)).some(Boolean), false);
assert.equal(press('Enter', 3001).complete, false);
assert.equal(run(sequence.slice(0, -1)).some(Boolean), false);
matcher.reset();
assert.equal(press('Enter').complete, false);
assert.equal(run([12, 12, 13, 13, 14, 15, 14, 15, 1, 0, 9].map(n => TITLE_PAD_KEYS[n])).at(-1), true);
assert.equal(press('KeyA').matched, false);
assert.equal(press('KeyB').matched, false);
assert.equal(run(sequence.slice(0, 8)).some(Boolean), false);
assert.deepEqual(press('KeyB'), { matched: true, complete: false });
assert.deepEqual(press('KeyA'), { matched: true, complete: false });
assert.deepEqual(press('Enter'), { matched: true, complete: true });
console.log('Title salute: sequence, repeat, overlap, timeout, reset, mapping and normal confirm/back checks passed.');
