import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createGame, advance, timeLeft, shuffle} from '../dist/games/the-floor/engine.mjs';
import {categories, difficulties, defaultTopic, cardMeta, cardCount, normalizeTopic, selectDeckIndices} from '../dist/games/the-floor/config.mjs';
import {cards} from '../dist/games/the-floor/deck.mjs';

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
test('catalog metadata aligns with visual deck and keeps bilingual labels valid', () => {
  assert.equal(cardCount, cards.length);
  assert.equal(cardMeta.length, cards.length);
  const subByCat = new Map(categories.map(c => [c.id, new Set(c.subcategories.map(s => s.id))]));
  for (const cat of categories) {
    assert.equal(cat.label.length, 2);
    assert.equal(cat.promptLabel.length, 2);
    assert.ok(cat.subcategories.length >= 4);
    for (const sub of cat.subcategories) assert.equal(sub.label.length, 2);
  }
  for (const diff of difficulties) {
    assert.equal(diff.label.length, 2);
    assert.equal(diff.short.length, 2);
  }
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const [cat, sub, minL, maxL] = cardMeta[i];
    assert.equal(card.category, cat);
    assert.equal(card.subcategory, sub);
    assert.deepEqual(card.levels, [minL, maxL]);
    assert.ok(subByCat.get(cat)?.has(sub), `Unknown subcategory ${cat}/${sub}`);
    assert.ok(Number.isInteger(minL) && Number.isInteger(maxL) && minL >= 1 && minL <= maxL && maxL <= 5);
    assert.equal(card.answer.length, 2);
    assert.ok(card.answer.every(text => typeof text === 'string' && text.trim().length > 0));
  }
});
test('every subcategory covers all 5 smooth difficulty levels with gradual overlap', () => {
  for (const cat of categories) {
    for (const sub of cat.subcategories) {
      const levelSets = [1, 2, 3, 4, 5].map(level => new Set(selectDeckIndices({category: cat.id, subcategories: [sub.id], difficulty: level})));
      for (let i = 0; i < 5; i++) {
        assert.ok(levelSets[i].size >= 4, `${cat.id}/${sub.id} level ${i + 1} has too few cards (${levelSets[i].size})`);
      }
      // Adjacent levels overlap smoothly; Level 1 and Level 5 stay separated.
      const l1l2Overlap = [...levelSets[0]].filter(id => levelSets[1].has(id)).length;
      const l1l5Overlap = [...levelSets[0]].filter(id => levelSets[4].has(id)).length;
      assert.ok(l1l2Overlap > 0, `Expected smooth L1/L2 overlap in ${cat.id}/${sub.id}`);
      assert.equal(l1l5Overlap, 0, `Expected L1 and L5 not to overlap in ${cat.id}/${sub.id}`);
      const allCount = selectDeckIndices({category: cat.id, subcategories: [sub.id], difficulties: [1, 2, 3, 4, 5]}).length;
      assert.ok(allCount > levelSets[0].size);
      const combo12 = selectDeckIndices({category: cat.id, subcategories: [sub.id], difficulties: [1, 2]});
      const expectedUnion = new Set([...levelSets[0], ...levelSets[1]]);
      assert.equal(combo12.length, expectedUnion.size);
      assert.ok(combo12.every(id => expectedUnion.has(id)));
      const combo234 = selectDeckIndices({category: cat.id, subcategories: [sub.id], difficulties: [2, 3, 4]});
      const expected234 = new Set([...levelSets[1], ...levelSets[2], ...levelSets[3]]);
      assert.equal(combo234.length, expected234.size);
      assert.ok(combo234.length >= levelSets[2].size);
    }
  }
});
test('normalizeTopic validates, deduplicates, sorts difficulties, supports legacy single difficulty, and rejects invalid selections', () => {
  assert.deepEqual(normalizeTopic(null), defaultTopic);
  assert.deepEqual(
    normalizeTopic({category: 'brands', subcategories: ['cars', 'tech', 'cars'], difficulties: [4, 2, 3, 2]}),
    {category: 'brands', subcategories: ['cars', 'tech'], difficulties: [2, 3, 4]}
  );
  assert.deepEqual(
    normalizeTopic({category: 'brands', subcategories: ['cars'], difficulty: 3}),
    {category: 'brands', subcategories: ['cars'], difficulties: [3]}
  );
  assert.deepEqual(
    normalizeTopic({category: 'brands', subcategories: ['cars'], difficulty: 'all'}),
    {category: 'brands', subcategories: ['cars'], difficulties: [1, 2, 3, 4, 5]}
  );
  for (const bad of [
    'flags',
    {category: 'unknown', subcategories: ['europe'], difficulties: [2]},
    {category: 'flags', subcategories: [], difficulties: [2]},
    {category: 'flags', subcategories: ['cars'], difficulties: [2]},
    {category: 'flags', subcategories: ['europe'], difficulties: []},
    {category: 'flags', subcategories: ['europe'], difficulties: [0, 2]},
    {category: 'flags', subcategories: ['europe'], difficulties: [2, 6]},
    {category: 'flags', subcategories: ['europe'], difficulties: [2.5]},
    {category: 'flags', subcategories: ['europe'], difficulty: 0},
    {category: 'flags', subcategories: ['europe'], difficulty: 6},
    {category: 'flags', subcategories: ['europe'], difficulty: 2.5},
    {category: 'flags', subcategories: ['europe'], difficulty: 'hard'},
  ]) {
    assert.equal(normalizeTopic(bad), null);
    assert.deepEqual(selectDeckIndices(bad), []);
  }
});
test('card SVG assets do not leak answers in filenames or metadata tags', () => {
  for (const card of cards) {
    assert.match(card.image, /\/cards\/\d{3}\.svg$/);
    const svg = readFileSync(fileURLToPath(card.image), 'utf8');
    assert.ok(svg.startsWith('<svg'));
    assert.equal(/<(?:title|desc|metadata)\b/i.test(svg), false, `Metadata tag found in ${card.image}`);
    assert.equal(/flag-icons-/i.test(svg), false, `Unstripped flag-icons id found in ${card.image}`);
  }
});
