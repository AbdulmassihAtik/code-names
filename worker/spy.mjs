const lifetime = 12 * 60 * 60 * 1000;
const token = /^[a-f0-9]{64}$/;
const fail = status => new Response(null,{status});

// Only the host knows the random write token. Its digest is the read-only ID.
export async function spyRequest(request, env, readBody) {
  const url = new URL(request.url);
  let id, payload;
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return fail(403);
    const secret = request.headers.get('X-Spy-Host');
    if (!token.test(secret)) return fail(403);
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret));
    id = Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    try { payload = JSON.parse(await readBody(request)); } catch { return fail(400); }
    if (!validSnapshot(payload)) return fail(400);
  } else if (request.method === 'GET') {
    id = url.searchParams.get('id');
    if (!token.test(id)) return fail(400);
  } else return fail(405);
  const namespace = env.SPY_BOARDS;
  const room = namespace.get(namespace.idFromName(id));
  // Do not forward cookies, client headers or the host token to storage.
  const result = await room.fetch('https://spy.internal/',payload ?
    {method:'POST',body:JSON.stringify(payload)} : {});
  return payload && result.ok ? Response.json({id}) : result;
}

function validSnapshot(data) {
  if (!data || !Number.isSafeInteger(data.rev) || data.rev<0 ||
      !Number.isSafeInteger(data.reset) || data.reset<0 || data.reset>data.rev ||
      !Number.isInteger(data.index) || data.index<0 || data.index>5 ||
      !Array.isArray(data.revealed) || data.revealed.length>64) return false;
  let size = [6,6,6,7,8][data.index];
  if (data.index===5) {
    const {seed,count,size:side,target,difficulty,edition}=data.config ?? {};
    if (typeof seed!=='string' || !seed || seed.trim()!==seed || seed.length>48 ||
        (edition!==undefined && edition!==1 && edition!==2) ||
        ![2,3,4].includes(count) || ![4,5,6,7,8].includes(side) ||
        !['easy','normal','hard'].includes(difficulty) ||
        !Number.isInteger(target) || target<2 || target*count>side**2-2) return false;
    size=side;
  }
  if(data.teamNames!==undefined){
    const roles=['R','B','G','Y'].slice(0,data.index===5?data.config.count:4);
    if(!data.teamNames || typeof data.teamNames!=='object' || Array.isArray(data.teamNames) ||
      !Object.entries(data.teamNames).every(([role,name])=>roles.includes(role) &&
        typeof name==='string' && name.trim() && name.length<=20)) return false;
  }
  return data.revealed.every(i=>Number.isInteger(i) && i>=0 && i<size**2);
}

export class SpyBoard {
  constructor(ctx) { this.storage=ctx.storage; }
  async fetch(request) {
    const incoming=request.method==='POST' ? await request.json() : null;
    const saved=await this.storage.get('board');
    if (!incoming) {
      return saved && saved.expires>Date.now() ? Response.json(saved.snapshot) : fail(404);
    }
    if (saved && saved.expires<=Date.now()) return fail(410);
    if (!saved || saved.snapshot.rev<incoming.rev) {
      const expires=saved?.expires ?? Date.now()+lifetime;
      await Promise.all([this.storage.put('board',{snapshot:incoming,expires}),this.storage.setAlarm(expires)]);
    }
    return fail(204);
  }
  async alarm() {
    const saved=await this.storage.get('board');
    if (saved && saved.expires<=Date.now()) await this.storage.deleteAll();
  }
}
