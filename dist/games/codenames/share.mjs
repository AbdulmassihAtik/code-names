import {activeTeams,boardAt,view} from './game.mjs';
import {toWire} from './timer.mjs';
import {newToken,roomRequest} from './room-api.mjs';

const endpoint='/api/codenames/spy';
const slot=index=>'asmaa.plus.codenames.spy.host.'+index;
const memory=new Map();
let durable=true;
function read(index) {
  if(!durable) return memory.get(index);
  try { return JSON.parse(localStorage.getItem(slot(index))); }
  catch { return memory.get(index); }
}
function save(index,share) {
  memory.set(index,share);
  try {
    if(share) localStorage.setItem(slot(index),JSON.stringify(share));
    else localStorage.removeItem(slot(index));
  } catch {durable=false;}
}

const ahead=(share,s)=>Math.max(share.rev??0,share.reset)>s.rev;

function current(index,share){
  const latest=read(index);
  return latest?.token===share.token && latest.rev===share.rev;
}

function snapshot(s,share) {
  const board=boardAt(s);
  const teamNames=s.teamNames && Object.fromEntries(activeTeams(board).map(k=>[k,s.teamNames[k]]));
  return {index:s.active,teamNames,config:board.custom?s.config:undefined,
    timer:s.timers?.[s.active]?toWire(s.timers[s.active]):undefined,
    rev:s.rev,reset:share.reset,revealed:[...view(board,s.logs[s.active]).cards]};
}

async function publish(s,share) {
  if(share.room){
    try{return await roomRequest(share.token,{op:'publish',snapshot:snapshot(s,share)});}
    catch(error){if([404,410].includes(error.status))return null;throw error;}
  }
  // Keep updating existing split links until the host creates a lobby.
  const response=await fetch(endpoint,{
    method:'POST',headers:{'X-Spy-Host':share.token,'Content-Type':'application/json'},
    body:JSON.stringify(snapshot(s,share)),
    signal:AbortSignal.timeout(8000)
  });
  if(response.status===410) return null;
  if(!response.ok) throw Object.assign(new Error('Spy update failed'),{status:response.status});
  const ids=await response.json();
  const validId=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
  if(!validId(ids?.id) || !validId(ids.playerId) || ids.id===ids.playerId)throw new Error('Invalid board links');
  return ids;
}

export async function syncSpies(s,action,onFailure) {
  if(action==='generate'){
    const old=read(s.active);
    save(s.active,null);
    if(old?.room)await roomRequest(old.token,{op:'close'}).catch(()=>onFailure());
    return;
  }
  const share=read(s.active);
  if(!share)return;
  if(share.until<=Date.now()){save(s.active,null);return;}
  if(ahead(share,s)){save(s.active,null);onFailure();return;}
  // Record before sending so a late response cannot overwrite a newer slot.
  share.rev=s.rev;
  if(action==='reset') share.reset=s.rev;
  save(s.active,share);
  for(const delay of [0,1500,5000]){
    if(delay) await new Promise(resolve=>setTimeout(resolve,delay));
    if(!current(s.active,share))return;
    try {
      if(await publish(s,share)) return;
      if(!current(s.active,share))return;
      save(s.active,null);
      break;
    } catch(error) {
      if(!current(s.active,share))return;
      const code=error.status;
      if(code>=400 && code<500 && code!==408 && code!==429){
        onFailure(error);
        return;
      }
    }
  }
  onFailure();
}

export function activeRoom(s){
  const cached=read(s.active);
  return cached?.room && cached.until>Date.now() && !ahead(cached,s)?cached:null;
}

// A waiting lobby can move from a printed board to the custom slot. Keep
// the invitation and assigned seats, but never replace another live room.
export async function configureRoom(previous,next,id){
  const share=activeRoom(previous);
  const destination=activeRoom(next);
  if(share?.room!==id || share.started || (destination && destination.room!==id))
    throw Object.assign(new Error('Room changed'),{code:'stale'});
  const updated={...share,rev:next.rev,reset:next.rev};
  await manageRoom(previous.active,id,{op:'configure',snapshot:snapshot(next,updated)});
  save(next.active,updated);
  if(next.active!==previous.active)save(previous.active,null);
}

export async function openRoom(s,isCurrent=()=>true){
  const cached=activeRoom(s);
  const share=cached??{token:newToken(),reset:0,rev:s.rev};
  const result=cached?await publish(s,share):await roomRequest(share.token,{op:'create',snapshot:snapshot(s,share)});
  if(!result || result.rev>s.rev){
    if(current(s.active,share))save(s.active,null);
    throw Object.assign(new Error('Expired room'),{code:'spyExpired'});
  }
  if(!isCurrent() || (cached?!current(s.active,cached):activeRoom(s)))throw new Error('Room superseded');
  if(!/^[a-f0-9]{64}$/.test(result.id) || !Number.isSafeInteger(result.until))throw new Error('Invalid room');
  save(s.active,{...share,room:result.id,rev:s.rev,until:result.until,started:result.started});
  return result;
}

export async function manageRoom(index,id,data){
  const share=read(index);
  if(!share || share.room!==id)throw Object.assign(new Error('Room changed'),{code:'spyExpired'});
  const result=await roomRequest(share.token,data);
  const latest=read(index);
  if(latest?.room===id){
    if(result.closed)save(index,null);
    else if(result.started && !latest.started)save(index,{...latest,started:true});
  }
  return result;
}
