import {activeTeams,boardAt,view} from './game.mjs';
import {toWire} from './timer.mjs';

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

async function publish(s,share) {
  const board=boardAt(s);
  const teamNames=s.teamNames && Object.fromEntries(activeTeams(board).map(k=>[k,s.teamNames[k]]));
  const response=await fetch(endpoint,{
    method:'POST',headers:{'X-Spy-Host':share.token,'Content-Type':'application/json'},
    body:JSON.stringify({index:s.active,teamNames,config:board.custom?s.config:undefined,
      timer:s.timers?.[s.active]?toWire(s.timers[s.active]):undefined,
      rev:s.rev,reset:share.reset,revealed:[...view(board,s.logs[s.active]).cards]}),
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
  if(action==='generate'){save(s.active,null);return;}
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

export async function shareLinks(s,isCurrent=()=>true) {
  const cached=read(s.active);
  let ids;
  if(cached && cached.until>Date.now() && !ahead(cached,s)){
    cached.rev=s.rev;
    save(s.active,cached);
    ids=await publish(s,cached);
  }
  if(!ids){
    if(cached){
      if(!current(s.active,cached))throw new Error('Spy link changed');
      save(s.active,null);
    }
    const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    const share={token,rev:s.rev,reset:0,until:Date.now()+12*60*60*1000};
    ids=await publish(s,share);
    if(!ids || !isCurrent() || read(s.active))throw new Error('Spy link expired or superseded');
    save(s.active,share);
  }
  function link(view,id){
    const url=new URL('./',location.href);
    url.searchParams.set('view',view);
    url.hash=id;
    return url.href;
  }
  return {spy:link('spy',ids.id),player:link('player',ids.playerId)};
}
