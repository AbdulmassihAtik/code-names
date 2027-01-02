import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.mjs';
import {RoomConnection, createRoom} from '../dist/games/the-floor/room.mjs';
import {FloorRoom} from '../worker/floor-room.mjs';
import {cards} from '../dist/games/the-floor/deck.mjs';
import {cardCount, defaultTopic, selectDeckIndices} from '../dist/games/the-floor/config.mjs';

const origin = 'https://example.test';
const token = 'test-controller-capability';
function fixture() {
  const data = new Map(); let queue = Promise.resolve();
  const sockets = [];
  const counts = {reads: 0, writes: 0};
  const makeSocket = () => {
    const ws = {
      sent: [], closed: null,
      send(message) { this.sent.push(message); },
      close(code, reason) { this.closed = {code, reason}; }
    };
    sockets.push(ws);
    return ws;
  };
  const storage = {
    get: async key => { counts.reads++; return structuredClone(data.get(key)); },
    put: async (key, value) => { counts.writes++; data.set(key, structuredClone(value)); },
    setAlarm: async value => { data.set('alarm', value); },
    deleteAll: async () => { data.clear(); }
  };
  const ctx = {
    storage,
    getWebSockets: () => sockets.filter(ws => !ws.closed),
    acceptWebSocket: ws => sockets.push(ws),
    blockConcurrencyWhile(fn) {
      const result = queue.then(fn); queue = result.catch(() => {}); return result;
    }
  };
  let room = new FloorRoom(ctx);
  const reload = () => { room = new FloorRoom(ctx); return room; };
  const get = () => room.fetch(new Request(origin + '/api/the-floor/rooms/id'));
  const post = (body, capability = token) => room.fetch(new Request(origin + '/api/the-floor/rooms/id', {
    method: 'POST', headers: {Authorization: 'Bearer ' + capability}, body: JSON.stringify(body)
  }));
  const initialize = () => room.fetch(new Request(origin + '/initialize', {method: 'POST', body: JSON.stringify({token})}));
  return {data, counts, get room() { return room; }, reload, sockets, makeSocket, get, post, initialize};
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
test('server validates names, duration, topic filters, actions, and bounded request size', async () => {
  const f = fixture(); await f.initialize();
  for (const body of [
    null,
    {...prepare, names: ['a']},
    {...prepare, names: ['a', ' ']},
    {...prepare, names: ['a'.repeat(33), 'b']},
    {...prepare, seconds: 120},
    {...prepare, topic: {category: 'unknown', subcategories: ['europe'], difficulties: [2]}},
    {...prepare, topic: {category: 'flags', subcategories: [], difficulties: [2]}},
    {...prepare, topic: {category: 'flags', subcategories: ['cars'], difficulties: [2]}},
    {...prepare, topic: {category: 'brands', subcategories: ['cars'], difficulties: []}},
    {...prepare, topic: {category: 'brands', subcategories: ['cars'], difficulties: [1, 9]}},
    {...prepare, topic: {category: 'brands', subcategories: ['cars'], difficulty: 9}},
    {...prepare, action: 'replaceState'}
  ]) {
    assert.ok([400, 409].includes((await f.post(body)).status));
  }
  assert.equal((await f.post({...prepare, padding: 'x'.repeat(3000)})).status, 400);
});
test('commands use server time, filter decks by category/subcategories/difficulty, and apply once', async () => {
  const f = fixture(); await f.initialize();
  const topic = {category: 'brands', subcategories: ['cars', 'tech'], difficulties: [2, 3, 4]};
  const expected = new Set(selectDeckIndices(topic));
  let packet = await (await f.post({...prepare, topic, state: {winner: 1}})).json();
  assert.equal(packet.state.status, 'ready');
  assert.deepEqual(packet.state.topic, topic);
  assert.equal(packet.state.deck.length, expected.size);
  assert.ok(packet.state.deck.every(i => expected.has(i)));
  assert.ok(packet.state.deck.length > selectDeckIndices({category: 'brands', subcategories: ['cars', 'tech'], difficulties: [3]}).length);
  packet = await (await f.post({action: 'resume', revision: packet.revision, now: -100000})).json();
  assert.ok(Math.abs(packet.state.deadline - packet.serverNow - 45000) < 1000);
  const responses = await Promise.all([f.post({action: 'correct', revision: 2}), f.post({action: 'correct', revision: 2})]);
  assert.deepEqual(responses.map(r => r.status), [200, 409]);
  packet = await (await f.get()).json();
  assert.equal(packet.state.active, 1); assert.equal(packet.state.cursor, 1); assert.equal(packet.revision, 3);
});
test('prepare without explicit topic falls back to defaultTopic', async () => {
  const f = fixture(); await f.initialize();
  const packet = await (await f.post(prepare)).json();
  assert.deepEqual(packet.state.topic, defaultTopic);
  assert.equal(packet.state.deck.length, selectDeckIndices(defaultTopic).length);
});
test('pass and pause remain authoritative across room instance recreation', async () => {
  const f = fixture(); await f.initialize(); await f.post(prepare);
  await f.post({action: 'resume', revision: 1});
  await f.post({action: 'pass', revision: 2});
  const writesBeforeNoop = f.counts.writes;
  let packet = await (await f.post({action: 'correct', revision: 3})).json();
  assert.equal(packet.revision, 3); assert.equal(f.counts.writes, writesBeforeNoop);
  assert.equal(packet.state.active, 0); assert.equal(packet.state.cursor, 1);
  packet = await (await f.post({action: 'pause', revision: 3})).json();
  assert.equal(packet.revision, 4);
  assert.equal(packet.state.status, 'paused'); assert.ok(packet.state.penaltyLeft > 0);
  const restored = new FloorRoom({storage: {get: async key => structuredClone(f.data.get(key))}, blockConcurrencyWhile: fn => fn()});
  const after = await (await restored.fetch(new Request(origin + '/state'))).json();
  assert.deepEqual(after.state, packet.state);
});
test('expired player clock is persisted and revision prevents a late correct command', async () => {
  const f = fixture(); await f.initialize(); await f.post(prepare); await f.post({action: 'resume', revision: 1});
  f.data.get('room').state.deadline = Date.now() - 1;
  f.reload();
  const response = await f.post({action: 'correct', revision: 2});
  assert.equal(response.status, 409);
  const packet = await response.json();
  assert.equal(packet.state.status, 'finished'); assert.equal(packet.state.winner, 1);
  assert.equal(f.data.get('room').state.status, 'finished');
});
test('the first rematch after timeout succeeds once without accepting stale commands', async () => {
  const f = fixture(); await f.initialize(); await f.post(prepare); await f.post({action: 'resume', revision: 1});
  f.data.get('room').state.deadline = Date.now() - 1;
  f.reload();
  const rematch = {...prepare, revision: 2, names: ['New', 'Players']};
  const response = await f.post(rematch);
  assert.equal(response.status, 200);
  const packet = await response.json();
  assert.equal(packet.state.status, 'ready');
  assert.deepEqual(packet.state.names, rematch.names);
  assert.equal((await f.post(rematch)).status, 409);
  assert.equal((await f.post({action: 'correct', revision: 2})).status, 409);
});
test('expired and cleaned rooms cannot be read or changed', async () => {
  const f = fixture(); assert.equal((await f.get()).status, 404); await f.initialize();
  f.data.get('room').expires = Date.now() - 1;
  f.reload();
  assert.equal((await f.get()).status, 404); assert.equal((await f.post(prepare)).status, 404);
  await f.room.alarm(); assert.equal(f.data.size, 0); assert.equal((await f.get()).status, 404);
});
test('router enforces same-origin writes, isolates API paths, and falls back to assets', async () => {
  const env = {
    ASSETS: {fetch: async () => new Response('asset')}, FLOOR_ROOMS: {},
    SITE_PIN: '123456', SESSION_SECRET: crypto.randomUUID(),
    LOGIN_RATE_LIMITER: {limit: async () => ({success: true})}
  };
  for (const options of [{}, {method: 'POST'}, {headers: {Upgrade: 'websocket', Origin: origin}}]) {
    const response = await worker.fetch(new Request(origin + '/api/the-floor/rooms', options), env);
    assert.equal(response.status, 401);
  }
  const login = await worker.fetch(new Request(origin + '/auth/login', {
    method: 'POST', headers: {Origin: origin}, body: new URLSearchParams({pin: env.SITE_PIN})
  }), env);
  const cookie = login.headers.get('Set-Cookie').split(';')[0];
  const signed = (url, options) => {
    const request = new Request(url, options);
    request.headers.set('Cookie', cookie);
    return request;
  };
  assert.equal(await (await worker.fetch(signed(origin + '/games/the-floor/'), env)).text(), 'asset');
  assert.equal((await worker.fetch(signed(origin + '/api/the-floor/rooms', {method: 'POST'}), env)).status, 403);
  assert.equal((await worker.fetch(signed(origin + '/api/the-floor/rooms', {method: 'POST', headers: {Origin: 'https://evil.test'}}), env)).status, 403);
  assert.equal((await worker.fetch(signed(origin + '/api/the-floor/rooms/11111111-1111-1111-1111-111111111111', {
    headers: {Upgrade: 'websocket', Origin: 'https://evil.test'}
  }), env)).status, 403);
  assert.equal((await worker.fetch(signed(origin + '/api/the-floor/rooms/11111111-1111-1111-1111-111111111111', {
    method: 'POST', headers: {Upgrade: 'websocket', Origin: origin}
  }), env)).status, 405);
  assert.equal((await worker.fetch(signed(origin + '/api/the-floor/rooms', {method: 'DELETE'}), env)).status, 405);
  assert.equal((await worker.fetch(signed(origin + '/api/the-floor/rooms/not-a-room'), env)).status, 404);
  assert.equal((await worker.fetch(signed(origin + '/api/the-floor/initialize'), env)).status, 404);
  const unavailable = await worker.fetch(signed(origin + '/api/the-floor/rooms'), {...env, FLOOR_ROOMS: undefined});
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), {error: 'unavailable'});

  // Node's Response constructor does not support Cloudflare's 101 extension.
  const upgrade = {status: 101, webSocket: {}};
  env.FLOOR_ROOMS = {idFromName: name => name, get: () => ({fetch: async () => upgrade})};
  const socket = await worker.fetch(signed(origin + '/api/the-floor/rooms/11111111-1111-1111-1111-111111111111', {
    headers: {Upgrade: 'websocket', Origin: origin}
  }), env);
  assert.equal(socket, upgrade);
});
test('WebSocket commands verify capability, broadcast to peers, handle conflicts, and close on expiry', async () => {
  const f = fixture(); await f.initialize();
  const controller = f.makeSocket(), display = f.makeSocket();
  f.room.webSocketMessage(controller, 'ping');
  assert.deepEqual(controller.sent.pop(), 'pong');
  await f.room.webSocketMessage(display, JSON.stringify({type: 'sync', id: 1}));
  const synced = JSON.parse(display.sent.pop());
  assert.equal(synced.type, 'state'); assert.equal(synced.id, 1); assert.equal(synced.revision, 0);
  assert.equal(JSON.stringify(synced).includes(token), false);
  await f.room.webSocketMessage(display, JSON.stringify({type: 'command', id: 2, ...prepare}));
  const denied = JSON.parse(display.sent.pop());
  assert.equal(denied.type, 'ack'); assert.equal(denied.status, 403);
  assert.equal(controller.sent.length, 0);
  const wsTopic = {category: 'maps', subcategories: ['europe'], difficulties: [1, 2]};
  await f.room.webSocketMessage(controller, JSON.stringify({type: 'command', id: 3, token, ...prepare, topic: wsTopic}));
  const ack = JSON.parse(controller.sent.pop());
  const push = JSON.parse(display.sent.pop());
  assert.equal(ack.type, 'ack'); assert.equal(ack.id, 3); assert.equal(ack.status, 200); assert.equal(ack.revision, 1);
  assert.equal(push.type, 'state'); assert.equal(push.revision, 1); assert.equal(push.state.status, 'ready');
  assert.deepEqual(push.state.topic, wsTopic);
  assert.equal(push.state.deck.length, selectDeckIndices(wsTopic).length);
  await f.room.webSocketMessage(controller, JSON.stringify({type: 'command', id: 4, token, action: 'resume', revision: 1}));
  controller.sent.pop(); display.sent.pop();
  await Promise.all([
    f.room.webSocketMessage(controller, JSON.stringify({type: 'command', id: 5, token, action: 'correct', revision: 2})),
    f.room.webSocketMessage(controller, JSON.stringify({type: 'command', id: 6, token, action: 'correct', revision: 2}))
  ]);
  const [first, second] = controller.sent.splice(0).map(m => JSON.parse(m));
  assert.deepEqual([first.status, second.status], [200, 409]);
  assert.equal(display.sent.length, 1);
  assert.equal(JSON.parse(display.sent.pop()).revision, 3);
  await f.room.webSocketMessage(controller, 'x'.repeat(2500));
  assert.equal(JSON.parse(controller.sent.pop()).status, 400);
  // Warm instance cache avoids repeat storage.get calls; no-op resume does not write or broadcast.
  const readsBefore = f.counts.reads, writesBefore = f.counts.writes;
  await f.room.webSocketMessage(controller, JSON.stringify({type: 'command', id: 7, token, action: 'resume', revision: 3}));
  assert.equal(JSON.parse(controller.sent.pop()).revision, 3);
  assert.equal(f.counts.reads, readsBefore); assert.equal(f.counts.writes, writesBefore);
  assert.equal(display.sent.length, 0);
  // A failing sender socket must not prevent broadcasting a persisted state change to displays.
  controller.send = () => { throw new Error('dropped'); };
  await f.room.webSocketMessage(controller, JSON.stringify({type: 'command', id: 8, token, action: 'pause', revision: 3}));
  assert.equal(display.sent.length, 1);
  assert.equal(JSON.parse(display.sent.pop()).state.status, 'paused');
  await f.room.alarm();
  assert.equal(controller.closed?.code, 4004); assert.equal(display.closed?.code, 4004);
  assert.equal(f.data.size, 0);
});
test('wrangler config binds FLOOR_ROOMS for both production and preview deployments', () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  const expected = [{name: 'FLOOR_ROOMS', class_name: 'FloorRoom'}];
  for (const scope of [config, config.previews]) {
    assert.deepEqual(scope.durable_objects.bindings.filter(b => b.name === 'FLOOR_ROOMS'), expected);
  }
  // Production already has SpyBoard. The original Floor preview reached
  // game-rooms-v1 separately, starting with FloorRoom instead.
  assert.deepEqual(config.migrations.slice(0, 2), [
    {tag: 'spy-boards-v1', new_sqlite_classes: ['SpyBoard']},
    {tag: 'game-rooms-v1', new_sqlite_classes: ['FloorRoom']}
  ]);
});

test('room wake requires a fresh timestamp and failed handshakes or sync time out', t => {
  t.mock.timers.enable({apis: ['setTimeout', 'setInterval']});
  class Socket extends EventTarget {
    static OPEN = 1;
    static CLOSING = 2;
    readyState = 0;
    open() { this.readyState = 1; this.dispatchEvent(new Event('open')); }
    send(data) { this.last = JSON.parse(data); }
    close() { this.readyState = 3; }
    snapshot(id, serverNow) {
      this.dispatchEvent(new MessageEvent('message', {data: JSON.stringify({type: 'state', id, revision: 1, serverNow})}));
    }
  }
  const old = {WebSocket: globalThis.WebSocket, location: globalThis.location};
  globalThis.WebSocket = Socket;
  globalThis.location = new URL(origin);
  const c = new RoomConnection({room: 'test'}, () => {});
  t.after(() => {
    c.failFatal('roomExpired');
    globalThis.WebSocket = old.WebSocket;
    delete globalThis.location;
  });
  c.connect();
  const hung = c.ws;
  t.mock.timers.tick(8000);
  assert.equal(hung.readyState, 3);
  c.wake();
  const ws = c.ws;
  ws.open();
  const initial = ws.last.id;
  ws.snapshot(initial, 1000);
  assert.ok(c.healthy());
  c.wake();
  assert.equal(c.healthy(), false);
  assert.equal(ws.last.type, 'sync');
  ws.snapshot(initial, 2000);
  assert.equal(c.healthy(), false);
  ws.snapshot(ws.last.id, 60000);
  assert.ok(c.healthy());
  assert.ok(c.now() >= 60000);
  c.wake();
  t.mock.timers.tick(4000);
  assert.equal(c.healthy(), false);
  assert.equal(ws.readyState, 3);
  c.wake();
  const resumed = c.ws;
  resumed.open();
  resumed.snapshot(resumed.last.id, 70000);
  assert.ok(c.healthy());
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {onLine: false}});
  try {
    c.wake();
    assert.equal(c.healthy(), false);
    assert.equal(resumed.readyState, 3);
    assert.equal(c.reconnectTimer, null);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'navigator', previous);
    else delete globalThis.navigator;
  }
});

test('expired access stops reconnects and explains failed room creation', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, {status: 401}));
  await assert.rejects(createRoom(), /roomSignIn/);
  const c = new RoomConnection({room: 'test'}, () => {});
  await c.checkAccess();
  assert.ok(c.stopped);
  assert.equal(c.stopReason, 'roomSignIn');
});
