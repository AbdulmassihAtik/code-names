export {FloorRoom} from './floor-room.mjs';

const prefix = '/api/the-floor/rooms';
export const json = (body, status = 200) => Response.json(body, {
  status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/the-floor/')) return env.ASSETS.fetch(request);
    if (!['GET', 'POST'].includes(request.method)) return json({error: 'method'}, 405);
    const upgrade = request.headers.get('Upgrade')?.toLowerCase() === 'websocket';
    if ((request.method === 'POST' || upgrade) && request.headers.get('Origin') !== url.origin) return json({error: 'origin'}, 403);
    if (upgrade && request.method !== 'GET') return json({error: 'method'}, 405);
    if (!env.FLOOR_ROOMS) return json({error: 'unavailable'}, 503);
    if (url.pathname === prefix && request.method === 'POST') {
      const room = crypto.randomUUID();
      const token = crypto.randomUUID() + crypto.randomUUID();
      const stub = env.FLOOR_ROOMS.get(env.FLOOR_ROOMS.idFromName(room));
      const response = await stub.fetch(new Request(url.origin + '/initialize', {
        method: 'POST', body: JSON.stringify({token})
      }));
      if (!response.ok) return json({error: 'unavailable'}, 503);
      return json({room, token}, 201);
    }
    const match = url.pathname.match(/^\/api\/the-floor\/rooms\/([a-f0-9-]{36})$/);
    if (!match || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(match[1])) return json({error: 'notFound'}, 404);
    const stub = env.FLOOR_ROOMS.get(env.FLOOR_ROOMS.idFromName(match[1]));
    return stub.fetch(request);
  }
};
