import {createGame, advance, shuffle} from '../dist/games/the-floor/engine.mjs';
import {normalizeTopic, selectDeckIndices} from '../dist/games/the-floor/config.mjs';

const lifetime = 24 * 60 * 60 * 1000;
const UNLOADED = Symbol('unloaded');
const reply = (body, status = 200) => Response.json(body, {
  status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}
});
const safeSend = (ws, data) => { try { ws.send(data); } catch {} };
function isEffective(state, action, now) {
  if (!state) return false;
  if (action === 'resume') return state.status === 'ready' || state.status === 'paused';
  if (action === 'pause') return state.status === 'running';
  if (action === 'correct' || action === 'pass') return state.status === 'running' && now >= state.blockedUntil;
  return false;
}
async function smallBody(request) {
  if (Number(request.headers.get('Content-Length')) > 2048) throw new Error('size');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('body');
  let size = 0, chunks = [];
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2048) { await reader.cancel(); throw new Error('size'); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder().decode(bytes));
  } finally { reader.releaseLock(); }
}

// Every request and WebSocket message is serialized with storage I/O, so
// simultaneous commands cannot spend the same revision twice. Browsers never
// supply authoritative game state.
export class FloorRoom {
  constructor(ctx) {
    this.ctx = ctx;
    this.room = UNLOADED;
    if (typeof WebSocketRequestResponsePair !== 'undefined' && ctx.setWebSocketAutoResponse) {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    }
  }
  async loadRoom() {
    if (this.room === UNLOADED) this.room = (await this.ctx.storage.get('room')) ?? null;
    return this.room;
  }
  async saveRoom(next) {
    await this.ctx.storage.put('room', next);
    this.room = next;
    return next;
  }
  packet(room) {
    return {state: room.state, revision: room.revision, serverNow: Date.now(), expires: room.expires};
  }
  broadcast(payload, except = null) {
    const sockets = this.ctx.getWebSockets?.();
    if (!sockets?.length) return;
    const text = JSON.stringify(payload);
    for (const ws of sockets) {
      if (ws === except) continue;
      safeSend(ws, text);
    }
  }
  closeAll(code, reason) {
    for (const ws of this.ctx.getWebSockets?.() ?? []) {
      try { ws.close(code, reason); } catch {}
    }
  }
  async tickExpired(room, now) {
    if (room.state?.status === 'running' && now >= room.state.deadline) {
      const next = await this.saveRoom({...room, state: advance(room.state, 'tick', now), revision: room.revision + 1});
      return {room: next, expiredTick: true};
    }
    return {room, expiredTick: false};
  }
  async applyCommand(room, body, now) {
    // A rematch can itself be the first interaction that persists a timeout.
    // Compare prepare with the incoming revision, but reject late judging.
    const expectedRevision = room.revision;
    const ticked = await this.tickExpired(room, now);
    room = ticked.room;
    const expiredTick = ticked.expiredTick;
    if (!body || !Number.isInteger(body.revision) || body.revision !== expectedRevision ||
        (expiredTick && body.action !== 'prepare')) {
      return {status: 409, body: {...this.packet(room), error: 'conflict'}, changed: false, expiredTick};
    }
    let nextState;
    if (body.action === 'prepare') {
      if (![45, 60].includes(body.seconds) || !Array.isArray(body.names) || body.names.length !== 2 ||
        !body.names.every(n => typeof n === 'string' && n.trim() && n.length <= 32)) {
        return {status: 400, body: {error: 'setup'}, changed: false, expiredTick};
      }
      const rawTopic = body.topic !== undefined
        ? body.topic
        : (body.category !== undefined || body.subcategories !== undefined || body.difficulties !== undefined || body.difficulty !== undefined)
          ? {category: body.category, subcategories: body.subcategories, difficulties: body.difficulties, difficulty: body.difficulty}
          : null;
      const topic = normalizeTopic(rawTopic);
      const indices = topic ? selectDeckIndices(topic) : [];
      if (!topic || !indices.length) {
        return {status: 400, body: {error: 'setup'}, changed: false, expiredTick};
      }
      nextState = createGame(body.names.map(n => n.trim()), body.seconds, shuffle(indices), topic);
    } else {
      if (!['correct', 'pass', 'pause', 'resume'].includes(body.action) || !room.state) {
        return {status: 400, body: {error: 'action'}, changed: false, expiredTick};
      }
      const actionNow = Date.now();
      if (!isEffective(room.state, body.action, actionNow)) {
        return {status: 200, body: this.packet(room), changed: false, expiredTick};
      }
      nextState = advance(room.state, body.action, actionNow);
    }
    const next = await this.saveRoom({...room, state: nextState, revision: room.revision + 1});
    return {status: 200, body: this.packet(next), changed: true, expiredTick};
  }
  async fetch(request) {
    // Parse bounded POST bodies outside blockConcurrencyWhile so slow clients
    // do not stall the room lock or skew the server timestamp.
    let body, bodyError = false;
    if (request.method === 'POST') {
      try { body = await smallBody(request); } catch { bodyError = true; }
    }
    return this.ctx.blockConcurrencyWhile(async () => {
      let room = await this.loadRoom();
      const now = Date.now();
      if (new URL(request.url).pathname === '/initialize') {
        if (room) return reply({error: 'exists'}, 409);
        if (bodyError || typeof body?.token !== 'string' || !body.token) return reply({error: 'body'}, 400);
        const created = {token: body.token, expires: now + lifetime, revision: 0, state: null};
        await this.saveRoom(created);
        await this.ctx.storage.setAlarm(created.expires);
        return reply({ok: true});
      }
      const upgrade = request.headers.get('Upgrade')?.toLowerCase() === 'websocket';
      if (upgrade) {
        if (request.method !== 'GET') return reply({error: 'method'}, 405);
        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair);
        this.ctx.acceptWebSocket(server);
        if (!room || room.expires <= now) {
          safeSend(server, JSON.stringify({type: 'error', status: 404, error: 'expired'}));
          try { server.close(4004, 'expired'); } catch {}
        } else {
          const ticked = await this.tickExpired(room, now);
          const snapshot = this.packet(ticked.room);
          safeSend(server, JSON.stringify({type: 'state', ...snapshot}));
          if (ticked.expiredTick) this.broadcast({type: 'state', ...snapshot}, server);
        }
        return new Response(null, {status: 101, webSocket: client});
      }
      if (!room || room.expires <= now) return reply({error: 'expired'}, 404);
      if (request.method === 'POST' && request.headers.get('Authorization') !== 'Bearer ' + room.token) return reply({error: 'forbidden'}, 403);
      if (request.method === 'GET') {
        const ticked = await this.tickExpired(room, now);
        const snapshot = this.packet(ticked.room);
        if (ticked.expiredTick) this.broadcast({type: 'state', ...snapshot});
        return reply(snapshot);
      }
      if (request.method !== 'POST') return reply({error: 'method'}, 405);
      if (bodyError) return reply({error: 'body'}, 400);
      const result = await this.applyCommand(room, body, now);
      if (result.changed) this.broadcast({type: 'state', ...result.body});
      else if (result.expiredTick) this.broadcast({type: 'state', ...this.packet(this.room)});
      return reply(result.body, result.status);
    });
  }
  webSocketMessage(ws, message) {
    if (message === 'ping') {
      safeSend(ws, 'pong');
      return;
    }
    if (typeof message !== 'string' || message.length > 2048) {
      safeSend(ws, JSON.stringify({type: 'error', status: 400, error: 'body'}));
      return;
    }
    let body;
    try { body = JSON.parse(message); } catch {
      safeSend(ws, JSON.stringify({type: 'error', status: 400, error: 'body'}));
      return;
    }
    return this.ctx.blockConcurrencyWhile(async () => {
      const room = await this.loadRoom();
      const now = Date.now();
      if (!room || room.expires <= now) {
        safeSend(ws, JSON.stringify({type: 'error', status: 404, error: 'expired'}));
        try { ws.close(4004, 'expired'); } catch {}
        return;
      }
      if (body?.type === 'sync') {
        const ticked = await this.tickExpired(room, now);
        const snapshot = this.packet(ticked.room);
        safeSend(ws, JSON.stringify({type: 'state', id: body.id, ...snapshot}));
        if (ticked.expiredTick) this.broadcast({type: 'state', ...snapshot}, ws);
        return;
      }
      if (body?.type !== 'command') {
        safeSend(ws, JSON.stringify({type: 'error', status: 400, error: 'action'}));
        return;
      }
      if (typeof body.token !== 'string' || body.token !== room.token) {
        safeSend(ws, JSON.stringify({type: 'ack', id: body.id, status: 403, error: 'forbidden'}));
        return;
      }
      const result = await this.applyCommand(room, body, now);
      safeSend(ws, JSON.stringify({type: 'ack', id: body.id, status: result.status, ...result.body}));
      if (result.changed) this.broadcast({type: 'state', ...result.body}, ws);
      else if (result.expiredTick) this.broadcast({type: 'state', ...this.packet(this.room)}, ws);
    });
  }
  webSocketClose(ws, code, reason) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, reason); } catch {}
  }
  webSocketError(ws) {
    try { ws.close(1011, 'error'); } catch {}
  }
  alarm() {
    return this.ctx.blockConcurrencyWhile(async () => {
      this.closeAll(4004, 'expired');
      await this.ctx.storage.deleteAll();
      this.room = null;
    });
  }
}
