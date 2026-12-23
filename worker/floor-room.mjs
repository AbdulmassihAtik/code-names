import {createGame, advance, shuffle} from '../dist/games/the-floor/engine.mjs';
import {cardCount} from '../dist/games/the-floor/config.mjs';

const lifetime = 24 * 60 * 60 * 1000;
const reply = (body, status = 200) => Response.json(body, {
  status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}
});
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
    if (typeof WebSocketRequestResponsePair !== 'undefined' && ctx.setWebSocketAutoResponse) {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    }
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
      try { ws.send(text); } catch {}
    }
  }
  closeAll(code, reason) {
    for (const ws of this.ctx.getWebSockets?.() ?? []) {
      try { ws.close(code, reason); } catch {}
    }
  }
  async tickExpired(room, now) {
    if (room.state?.status === 'running' && now >= room.state.deadline) {
      room.state = advance(room.state, 'tick', now);
      room.revision++;
      await this.ctx.storage.put('room', room);
      return true;
    }
    return false;
  }
  async applyCommand(room, body, now) {
    const expiredTick = await this.tickExpired(room, now);
    if (!body || !Number.isInteger(body.revision) || body.revision !== room.revision) {
      return {status: 409, body: {...this.packet(room), error: 'conflict'}, changed: false, expiredTick};
    }
    if (body.action === 'prepare') {
      if (![45, 60].includes(body.seconds) || !Array.isArray(body.names) || body.names.length !== 2 ||
        !body.names.every(n => typeof n === 'string' && n.trim() && n.length <= 32)) {
        return {status: 400, body: {error: 'setup'}, changed: false, expiredTick};
      }
      room.state = createGame(body.names.map(n => n.trim()), body.seconds, shuffle(Array.from({length: cardCount}, (_, i) => i)));
    } else {
      if (!['correct', 'pass', 'pause', 'resume'].includes(body.action) || !room.state) {
        return {status: 400, body: {error: 'action'}, changed: false, expiredTick};
      }
      room.state = advance(room.state, body.action, Date.now());
    }
    room.revision++;
    await this.ctx.storage.put('room', room);
    return {status: 200, body: this.packet(room), changed: true, expiredTick};
  }
  fetch(request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const storage = this.ctx.storage;
      let room = await storage.get('room');
      const now = Date.now();
      if (new URL(request.url).pathname === '/initialize') {
        if (room) return reply({error: 'exists'}, 409);
        const {token} = await smallBody(request);
        room = {token, expires: now + lifetime, revision: 0, state: null};
        await storage.put('room', room);
        await storage.setAlarm(room.expires);
        return reply({ok: true});
      }
      const upgrade = request.headers.get('Upgrade')?.toLowerCase() === 'websocket';
      if (upgrade) {
        if (request.method !== 'GET') return reply({error: 'method'}, 405);
        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair);
        this.ctx.acceptWebSocket(server);
        if (!room || room.expires <= now) {
          server.send(JSON.stringify({type: 'error', status: 404, error: 'expired'}));
          server.close(4004, 'expired');
        } else {
          const expiredTick = await this.tickExpired(room, now);
          const snapshot = this.packet(room);
          server.send(JSON.stringify({type: 'state', ...snapshot}));
          if (expiredTick) this.broadcast({type: 'state', ...snapshot}, server);
        }
        return new Response(null, {status: 101, webSocket: client});
      }
      if (!room || room.expires <= now) return reply({error: 'expired'}, 404);
      if (request.method === 'POST' && request.headers.get('Authorization') !== 'Bearer ' + room.token) return reply({error: 'forbidden'}, 403);
      if (request.method === 'GET') {
        const expiredTick = await this.tickExpired(room, now);
        const snapshot = this.packet(room);
        if (expiredTick) this.broadcast({type: 'state', ...snapshot});
        return reply(snapshot);
      }
      if (request.method !== 'POST') return reply({error: 'method'}, 405);
      let body;
      try { body = await smallBody(request); } catch { return reply({error: 'body'}, 400); }
      const result = await this.applyCommand(room, body, now);
      if (result.changed) this.broadcast({type: 'state', ...result.body});
      else if (result.expiredTick) this.broadcast({type: 'state', ...this.packet(room)});
      return reply(result.body, result.status);
    });
  }
  webSocketMessage(ws, message) {
    if (message === 'ping') {
      try { ws.send('pong'); } catch {}
      return;
    }
    return this.ctx.blockConcurrencyWhile(async () => {
      if (typeof message !== 'string' || message.length > 2048) {
        ws.send(JSON.stringify({type: 'error', status: 400, error: 'body'}));
        return;
      }
      let body;
      try { body = JSON.parse(message); } catch {
        ws.send(JSON.stringify({type: 'error', status: 400, error: 'body'}));
        return;
      }
      const room = await this.ctx.storage.get('room');
      const now = Date.now();
      if (!room || room.expires <= now) {
        ws.send(JSON.stringify({type: 'error', status: 404, error: 'expired'}));
        try { ws.close(4004, 'expired'); } catch {}
        return;
      }
      if (body?.type === 'sync') {
        const expiredTick = await this.tickExpired(room, now);
        const snapshot = this.packet(room);
        ws.send(JSON.stringify({type: 'state', id: body.id, ...snapshot}));
        if (expiredTick) this.broadcast({type: 'state', ...snapshot}, ws);
        return;
      }
      if (body?.type !== 'command') {
        ws.send(JSON.stringify({type: 'error', status: 400, error: 'action'}));
        return;
      }
      if (typeof body.token !== 'string' || body.token !== room.token) {
        ws.send(JSON.stringify({type: 'ack', id: body.id, status: 403, error: 'forbidden'}));
        return;
      }
      const result = await this.applyCommand(room, body, now);
      ws.send(JSON.stringify({type: 'ack', id: body.id, status: result.status, ...result.body}));
      if (result.changed) this.broadcast({type: 'state', ...result.body}, ws);
      else if (result.expiredTick) this.broadcast({type: 'state', ...this.packet(room)}, ws);
    });
  }
  webSocketClose(ws, code, reason) {
    try { ws.close(code, reason); } catch {}
  }
  webSocketError(ws) {
    try { ws.close(1011, 'error'); } catch {}
  }
  async alarm() {
    this.closeAll(4004, 'expired');
    await this.ctx.storage.deleteAll();
  }
}
