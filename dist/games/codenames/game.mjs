import {boards} from './boards.mjs';

export const teams = ['R', 'B', 'G', 'Y'];
export const icons = {R:'falcon',B:'wolf',G:'tiger',Y:'bear',N:'neutral',X:'trap'};
export function fresh() {return {version:2,rev:0,active:0,logs:boards.map(()=>[])};}

export function view(board, events) {
  const cards = new Set(), scores = {R:0,B:0,G:0,Y:0};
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
  const i=s.active, v=view(boards[i],s.logs[i]);
  if(action.type==='switch') {
    if(!Number.isInteger(action.index)||!boards[action.index]||i===action.index)return s;
    return {...s,active:action.index,rev:s.rev+1};
  }
  const log=s.logs[i]; let next;
  if(action.type==='undo' && log.length) next=log.slice(0,-1);
  else if(action.type==='reset' && log.length) next=[];
  else if(action.type==='reveal' && !v.done && Number.isInteger(action.id) && boards[i].cards[action.id] && !v.cards.has(action.id)) next=[...log,{type:'reveal',id:action.id}];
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
    if(s && s.version===2 && Number.isSafeInteger(s.rev) && s.rev>=0 && Number.isInteger(s.active) && boards[s.active] && Array.isArray(s.logs) && s.logs.length===boards.length && s.logs.every((list,i)=>Array.isArray(list) && list.every(e=>e && (e.type==='end' || (e.type==='reveal' && Number.isInteger(e.id) && !!boards[i].cards[e.id]) || (e.type==='trap' && Array.isArray(e.teams) && e.teams.every(k=>teams.includes(k))))))) return s;
  } catch {}
  return fresh();
}
