import {boards} from './boards.mjs';
import {teams, generate, valid, edition} from './generator.mjs';
export {teams};
export const activeTeams = board => teams.slice(0,board.count ?? teams.length);
export const boardAt = (s,i=s.active) => i===boards.length && s.config ? generate({...s.config,edition:s.config.edition ?? 1}) : boards[i];
export const icons = {R:'falcon',B:'wolf',G:'tiger',Y:'bear',N:'neutral',X:'trap'};
export function fresh() {return {version:2,rev:0,active:0,logs:boards.map(()=>[])};}

export function view(board, events) {
  const teams = activeTeams(board);
  const cards = new Set(), scores = Object.fromEntries(teams.map(t=>[t,0]));
  let turn = 1, done = false, winners = [], last = null, count = 0;
  let trapThisTurn = false, hitTeams = [], restricted = [];
  for (const e of events) {
    if (!e || done) continue;
    if (e.type === 'reveal' && Number.isInteger(e.id) && board.cards[e.id] && !cards.has(e.id)) {
      cards.add(e.id); last=e.id; count++;
      const role=board.cards[e.id].role;
      if (role === 'X') trapThisTurn=true;
      if (teams.includes(role)) scores[role]++;
    } else if(e.type === 'trap' && trapThisTurn && Array.isArray(e.teams)) {
      hitTeams=teams.filter(t=>e.teams.includes(t));
    } else if(e.type === 'end' && (!trapThisTurn || hitTeams.length)) {
      const highest=Math.max(...Object.values(scores));
      if (highest===board.target || turn===board.limit) {
        done=true; winners=teams.filter(t=>scores[t]===highest);
      } else {
        turn++; count=0; restricted=hitTeams; hitTeams=[]; trapThisTurn=false;
      }
    }
  }
  return {cards,scores,turn,done,winners,last,count,restricted,trapThisTurn,hitTeams};
}
export function reduce(s, action) {
  if(action.type==='generate') {
    if(!valid(action.config)) return s;
    const {seed,count,size,difficulty,target}=action.config;
    return {...s, config:{seed,count,size,difficulty,target,edition}, active:boards.length, rev:s.rev+1,
      logs:[...s.logs.slice(0,boards.length), []]};
  }
  const i=s.active, board=boardAt(s), teams=activeTeams(board), v=view(board,s.logs[i]);
  if(action.type==='switch') {
    if(!Number.isInteger(action.index)||!boardAt(s,action.index)||i===action.index)return s;
    return {...s,active:action.index,rev:s.rev+1};
  }
  const log=s.logs[i]; let next;
  if(action.type==='undo' && log.length) next=log.slice(0,-1);
  else if(action.type==='reset' && log.length) next=[];
  else if(action.type==='reveal' && !v.done && Number.isInteger(action.id) && board.cards[action.id] && !v.cards.has(action.id)) next=[...log,{type:'reveal',id:action.id}];
  else if(action.type==='trap' && !v.done && v.trapThisTurn && Array.isArray(action.teams)) {
    const hits=teams.filter(k=>action.teams.includes(k));
    if(!hits.length || hits.join()===v.hitTeams.join())return s;
    next=[...log,{type:'trap',teams:hits}];
  } else if(action.type==='end' && !v.done && (!v.trapThisTurn||v.hitTeams.length)) next=[...log,{type:'end'}];
  else return s;
  const logs=s.logs.slice();logs[i]=next;
  return {...s,rev:s.rev+1,logs};
}
export function restore(raw) {
  if(!raw)return fresh();
  try {
    const s=JSON.parse(raw);
    if(s?.version!==2 || !Number.isSafeInteger(s.rev) || s.rev<0 ||
      !Number.isInteger(s.active) || !Array.isArray(s.logs)) return fresh();
    function validLog(list, length, roles) {
      return Array.isArray(list) && list.every(e=>e && (e.type==='end' ||
        (e.type==='reveal' && Number.isInteger(e.id) && e.id>=0 && e.id<length) ||
        (e.type==='trap' && Array.isArray(e.teams) && e.teams.every(k=>roles.includes(k)))
      ));
    }
    if(!boards.every((board,i)=>validLog(s.logs[i],board.cards.length,teams))) return fresh();
    if(s.config !== undefined) {
      if(valid(s.config) && s.logs.length===boards.length+1 &&
        validLog(s.logs[boards.length],s.config.size**2,activeTeams(s.config)) &&
        s.active>=0 && s.active<=boards.length) return s;
      // A damaged custom slot should never discard five unrelated games.
      return {version:2,rev:s.rev,active:boards[s.active]?s.active:0,logs:s.logs.slice(0,boards.length)};
    }
    if(boards[s.active] && s.logs.length===boards.length) return s;
  } catch {}
  return fresh();
}
