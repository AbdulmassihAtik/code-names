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

// Every request is serialized with storage I/O, so simultaneous commands cannot
// spend the same revision twice. Browsers never supply authoritative game state.
export class FloorRoom {
  constructor(ctx) { this.ctx = ctx; }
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
      if (!room || room.expires <= now) return reply({error: 'expired'}, 404);
      const packet = () => ({state: room.state, revision: room.revision, serverNow: Date.now(), expires: room.expires});
      if (request.method === 'POST' && request.headers.get('Authorization') !== 'Bearer ' + room.token) return reply({error: 'forbidden'}, 403);
      if (room.state?.status === 'running' && now >= room.state.deadline) {
        room.state = advance(room.state, 'tick', now); room.revision++;
        await storage.put('room', room);
      }
      if (request.method === 'GET') return reply(packet());
      if (request.method !== 'POST') return reply({error: 'method'}, 405);
      let body;
      try { body = await smallBody(request); } catch { return reply({error: 'body'}, 400); }
      if (!body || !Number.isInteger(body.revision) || body.revision !== room.revision) return reply({...packet(), error: 'conflict'}, 409);
      if (body.action === 'prepare') {
        if (![45, 60].includes(body.seconds) || !Array.isArray(body.names) || body.names.length !== 2 ||
          !body.names.every(n => typeof n === 'string' && n.trim() && n.length <= 32)) return reply({error: 'setup'}, 400);
        room.state = createGame(body.names.map(n => n.trim()), body.seconds, shuffle(Array.from({length: cardCount}, (_, i) => i)));
      } else {
        if (!['correct', 'pass', 'pause', 'resume'].includes(body.action) || !room.state) return reply({error: 'action'}, 400);
        room.state = advance(room.state, body.action, Date.now());
      }
      room.revision++;
      await storage.put('room', room);
      return reply(packet());
    });
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}
