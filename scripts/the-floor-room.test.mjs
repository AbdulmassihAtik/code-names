import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.mjs';
import {FloorRoom} from '../worker/floor-room.mjs';
import {cards} from '../dist/games/the-floor/deck.mjs';
import {cardCount} from '../dist/games/the-floor/config.mjs';

const origin = 'https://example.test';
const token = 'test-controller-capability';
function fixture() {
  const data = new Map(); let queue = Promise.resolve();
  const storage = {
    get: async key => structuredClone(data.get(key)),
    put: async (key, value) => { data.set(key, structuredClone(value)); },
    setAlarm: async value => { data.set('alarm', value); },
    deleteAll: async () => { data.clear(); }
  };
  const room = new FloorRoom({storage, blockConcurrencyWhile(fn) {
    const result = queue.then(fn); queue = result.catch(() => {}); return result;
  }});
  const get = () => room.fetch(new Request(origin + '/api/the-floor/rooms/id'));
  const post = (body, capability = token) => room.fetch(new Request(origin + '/api/the-floor/rooms/id', {
    method: 'POST', headers: {Authorization: 'Bearer ' + capability}, body: JSON.stringify(body)
  }));
  const initialize = () => room.fetch(new Request(origin + '/initialize', {method: 'POST', body: JSON.stringify({token})}));
  return {data, room, get, post, initialize};
}
const prepare = {action: 'prepare', revision: 0, names: ['Phone', 'Tablet'], seconds: 45};

test('server deck count matches visual deck', () => assert.equal(cardCount, cards.length));
test('room initializes empty, expires after 24 hours, and never exposes controller capability', async () => {
  const f = fixture(); await f.initialize();
  const response = await f.get(), packet = await response.json();
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(packet.state, null); assert.equal(packet.revision, 0);
  assert.ok(Math.abs(packet.expires - packet.serverNow - 86400000) < 1000);
  assert.equal(JSON.stringify(packet).includes(token), false);
  assert.equal(f.data.get('alarm'), packet.expires);
  assert.equal((await f.initialize()).status, 409);
});
test('presentation and incorrect capabilities cannot prepare or change the game', async () => {
  const f = fixture(); await f.initialize();
  for (const secret of ['', 'wrong']) assert.equal((await f.post(prepare, secret)).status, 403);
  assert.equal((await (await f.get()).json()).revision, 0);
});
test('server validates names, duration, actions, and bounded request size', async () => {
  const f = fixture(); await f.initialize();
  for (const body of [null, {...prepare, names: ['a']}, {...prepare, names: ['a', ' ']},
    {...prepare, names: ['a'.repeat(33), 'b']}, {...prepare, seconds: 120}, {...prepare, action: 'replaceState'}]) {
    assert.ok([400, 409].includes((await f.post(body)).status));
  }
  assert.equal((await f.post({...prepare, padding: 'x'.repeat(3000)})).status, 400);
});
test('commands use server time and cannot replace state; stale/concurrent commands apply once', async () => {
  const f = fixture(); await f.initialize();
  let packet = await (await f.post({...prepare, state: {winner: 1}})).json();
  assert.equal(packet.state.status, 'ready'); assert.equal(packet.state.deck.length, cardCount);
  packet = await (await f.post({action: 'resume', revision: packet.revision, now: -100000})).json();
  assert.ok(Math.abs(packet.state.deadline - packet.serverNow - 45000) < 1000);
  const responses = await Promise.all([f.post({action: 'correct', revision: 2}), f.post({action: 'correct', revision: 2})]);
  assert.deepEqual(responses.map(r => r.status), [200, 409]);
  packet = await (await f.get()).json();
  assert.equal(packet.state.active, 1); assert.equal(packet.state.cursor, 1); assert.equal(packet.revision, 3);
});
test('pass and pause remain authoritative across room instance recreation', async () => {
  const f = fixture(); await f.initialize(); await f.post(prepare);
  await f.post({action: 'resume', revision: 1});
  await f.post({action: 'pass', revision: 2});
  let packet = await (await f.post({action: 'correct', revision: 3})).json();
  assert.equal(packet.state.active, 0); assert.equal(packet.state.cursor, 1);
  packet = await (await f.post({action: 'pause', revision: 4})).json();
  assert.equal(packet.state.status, 'paused'); assert.ok(packet.state.penaltyLeft > 0);
  const restored = new FloorRoom({storage: {get: async key => structuredClone(f.data.get(key))}, blockConcurrencyWhile: fn => fn()});
  const after = await (await restored.fetch(new Request(origin + '/state'))).json();
  assert.deepEqual(after.state, packet.state);
});
test('expired player clock is persisted and revision prevents a late correct command', async () => {
  const f = fixture(); await f.initialize(); await f.post(prepare); await f.post({action: 'resume', revision: 1});
  f.data.get('room').state.deadline = Date.now() - 1;
  const response = await f.post({action: 'correct', revision: 2});
  assert.equal(response.status, 409);
  const packet = await response.json();
  assert.equal(packet.state.status, 'finished'); assert.equal(packet.state.winner, 1);
  assert.equal(f.data.get('room').state.status, 'finished');
});
test('expired and cleaned rooms cannot be read or changed', async () => {
  const f = fixture(); assert.equal((await f.get()).status, 404); await f.initialize();
  f.data.get('room').expires = Date.now() - 1;
  assert.equal((await f.get()).status, 404); assert.equal((await f.post(prepare)).status, 404);
  await f.room.alarm(); assert.equal(f.data.size, 0); assert.equal((await f.get()).status, 404);
});
test('router enforces same-origin writes, isolates API paths, and falls back to assets', async () => {
  const env = {ASSETS: {fetch: async () => new Response('asset')}, FLOOR_ROOMS: {}};
  assert.equal(await (await worker.fetch(new Request(origin + '/games/the-floor/'), env)).text(), 'asset');
  assert.equal((await worker.fetch(new Request(origin + '/api/the-floor/rooms', {method: 'POST'}), env)).status, 403);
  assert.equal((await worker.fetch(new Request(origin + '/api/the-floor/rooms', {method: 'POST', headers: {Origin: 'https://evil.test'}}), env)).status, 403);
  assert.equal((await worker.fetch(new Request(origin + '/api/the-floor/rooms', {method: 'DELETE'}), env)).status, 405);
  assert.equal((await worker.fetch(new Request(origin + '/api/the-floor/rooms/not-a-room'), env)).status, 404);
  assert.equal((await worker.fetch(new Request(origin + '/api/the-floor/initialize'), env)).status, 404);
  assert.equal((await worker.fetch(new Request(origin + '/api/the-floor/rooms'), {})).status, 503);
});
test('wrangler config binds FLOOR_ROOMS for both production and preview deployments', () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  const expected = [{name: 'FLOOR_ROOMS', class_name: 'FloorRoom'}];
  assert.deepEqual(config.durable_objects?.bindings, expected);
  assert.deepEqual(config.previews?.durable_objects?.bindings, expected);
  assert.ok(config.migrations?.some(m => m.new_sqlite_classes?.includes('FloorRoom')));
});
