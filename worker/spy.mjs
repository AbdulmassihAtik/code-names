import {boardAt} from '../dist/games/codenames/game.mjs';
import {fromWire,toWire} from '../dist/games/codenames/timer.mjs';

const lifetime = 12 * 60 * 60 * 1000;
const token = /^[a-f0-9]{64}$/;
const fail = status => new Response(null,{status});

async function digestId(value){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

function playerSnapshot(snapshot){
  const {size,cards}=boardAt(snapshot,snapshot.index);
  const {rev,revealed,teamNames}=snapshot;
  const visible=new Set(revealed);
  return {rev,size,teamNames,timer:snapshot.timer,cards:cards.map(({ar,de,role},i)=>
    visible.has(i) ? {ar,de,role} : {ar,de})};
}

export async function spyRequest(request, env, readBody) {
  const url = new URL(request.url);
  const player=url.pathname==='/api/codenames/player';
  if(request.method!=='GET' && (player || request.method!=='POST')){
    return new Response(null,{status:405,headers:{Allow:player?'GET':'GET, POST'}});
  }
  let id, playerId, payload;
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return fail(403);
    const secret = request.headers.get('X-Spy-Host');
    if (!token.test(secret)) return fail(403);
    id=await digestId(secret);
    playerId=await digestId('player:'+secret);
    try { payload = JSON.parse(await readBody(request)); } catch { return fail(400); }
    if (!validSnapshot(payload)) return fail(400);
    if(payload.timer)payload.timer=fromWire(payload.timer);
  } else {
    id = url.searchParams.get('id');
    if (!token.test(id)) return fail(400);
  }
  const namespace = env.SPY_BOARDS;
  // Do not forward cookies, client headers or the host token to storage.
  function room(name,snapshot,expires){
    return namespace.get(namespace.idFromName(name)).fetch('https://spy.internal/',snapshot ?
      {method:'POST',headers:expires?{'X-Room-Expires':String(expires)}:{},body:JSON.stringify(snapshot)} : {});
  }
  // Separate storage prevents switching the view or API to get the key.
  if(!payload)return room(player?'player:'+id:id);
  const result=await room(id,payload);
  if(!result.ok)return result;
  // A retry or an older host can arrive after a newer revision was accepted.
  const {snapshot,expires}=await result.json();
  const publicResult=await room('player:'+playerId,playerSnapshot(snapshot),expires);
  return publicResult.ok ? Response.json({id,playerId}) : publicResult;
}

function validSnapshot(data) {
  if (!data || !Number.isSafeInteger(data.rev) || data.rev<0 ||
      !Number.isSafeInteger(data.reset) || data.reset<0 || data.reset>data.rev ||
      !Number.isInteger(data.index) || data.index<0 || data.index>5 ||
      !Array.isArray(data.revealed) || data.revealed.length>64) return false;
  if(data.timer!==undefined && (!Number.isSafeInteger(data.timer?.ms) ||
      data.timer.ms<0 || typeof data.timer.running!=='boolean'))return false;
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
      if(!saved || saved.expires<=Date.now())return fail(404);
      const {snapshot}=saved;
      return Response.json(snapshot.timer?{...snapshot,timer:toWire(snapshot.timer)}:snapshot);
    }
    const deadline=request.headers.get('X-Room-Expires');
    const expires=saved?.expires ?? (deadline ? Number(deadline) : Date.now()+lifetime);
    if (expires<=Date.now()) return fail(410);
    let record=saved;
    if (!saved || saved.snapshot.rev<incoming.rev) {
      record={snapshot:incoming,expires};
      await Promise.all([this.storage.put('board',record),this.storage.setAlarm(expires)]);
    }
    return deadline ? fail(204) : Response.json(record);
  }
  async alarm() {
    const saved=await this.storage.get('board');
    if (saved && saved.expires<=Date.now()) await this.storage.deleteAll();
  }
}
