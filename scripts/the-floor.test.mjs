import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, advance, timeLeft, shuffle} from '../dist/games/the-floor/engine.mjs';

const ready = () => createGame(['A', 'B'], 60, [0, 1, 2]);
test('only active clock runs; a correct answer changes player and picture', () => {
  const start = advance(ready(), 'resume', 1000);
  assert.deepEqual(timeLeft(start, 4000), [57000, 60000]);
  const correct = advance(start, 'correct', 4000);
  assert.equal(correct.active, 1);
  assert.equal(correct.cursor, 1);
  assert.deepEqual(timeLeft(correct, 6000), [57000, 58000]);
  assert.equal(start.active, 0, 'transitions do not mutate the input');
});
test('pass blocks judging for three seconds and charges the same player', () => {
  const start = advance(ready(), 'resume', 1000);
  const pass = advance(start, 'pass', 2000);
  assert.equal(pass.active, 0);
  assert.equal(pass.cursor, 1);
  assert.equal(advance(pass, 'correct', 4999).active, 0);
  assert.equal(advance(pass, 'pass', 4999).cursor, 1);
  const correct = advance(pass, 'correct', 5000);
  assert.equal(correct.active, 1);
  assert.equal(correct.remaining[0], 56000);
});
test('pause freezes both clock and remaining pass delay', () => {
  const start = advance(ready(), 'resume', 1000);
  const pass = advance(start, 'pass', 2000);
  const paused = advance(pass, 'pause', 3000);
  assert.deepEqual(timeLeft(paused, 100000), [58000, 60000]);
  const resumed = advance(paused, 'resume', 100000);
  assert.equal(resumed.blockedUntil, 102000);
  assert.equal(resumed.deadline, 158000);
  assert.equal(advance(resumed, 'correct', 101999).active, 0);
});
test('expiry wins over judging, passing, or pausing at the exact deadline', () => {
  const start = advance(ready(), 'resume', 1000);
  for (const action of ['correct', 'pass', 'pause', 'tick']) {
    const result = advance(start, action, 61000);
    assert.equal(result.status, 'finished');
    assert.equal(result.winner, 1);
    assert.equal(result.remaining[0], 0);
    assert.deepEqual(advance(result, 'resume', 70000), result);
  }
});
test('saved deadlines survive reload and throttled ticks, including expiry during a pass', () => {
  const start = advance(ready(), 'resume', 1000);
  const pass = advance(start, 'pass', 60000);
  const restored = JSON.parse(JSON.stringify(pass));
  assert.equal(advance(restored, 'tick', 65000).winner, 1);
});
test('deck cycles safely and shuffle preserves every card without mutating its input', () => {
  let state = advance(ready(), 'resume', 0);
  for (let i = 1; i <= 3; i++) state = advance(state, 'correct', i * 1000);
  assert.equal(state.cursor, 0);
  const source = [0, 1, 2, 3];
  const mixed = shuffle(source, () => 0);
  assert.deepEqual([...mixed].sort(), source);
  assert.notDeepEqual(mixed, source);
});
