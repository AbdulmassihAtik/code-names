import {activeTeams,boardAt} from '../dist/games/codenames/game.mjs';
import {teamTarget} from '../dist/games/codenames/generator.mjs';
import {toWire} from '../dist/games/codenames/timer.mjs';

const error=(status,code)=>Response.json({error:code},{status});
const publicSeat=({key,name,team,spy})=>({key,name,team,spy});

function prepare(snapshot){
  const board=boardAt(snapshot,snapshot.index);
  const targets=Object.fromEntries(activeTeams(board).map(k=>[k,teamTarget(board,k)]));
  const {teamNames,rev,reset,timer,revealed}=snapshot;
  return {size:board.size,cards:board.cards.map(({ar,de,role})=>({ar,de,role})),
    targets,teamNames,rev,reset,timer,revealed};
}

function participant(room,seat){
  if(!seat)return error(403,'seatLost');
  const {started,snapshot}=room;
  const {teamNames,cards,size,rev,timer,reset,revealed,targets}=snapshot;
  const result={started,me:publicSeat(seat),teamNames};
  if(started && seat.team){
    const visible=new Set(revealed);
    result.board={size,rev,reset,revealed,targets,teamNames,timer:timer?toWire(timer):undefined,
      cards:cards.map(({ar,de,role},i)=>seat.spy || visible.has(i)?{ar,de,role}:{ar,de})};
  }
  return Response.json(result);
}

// Each lobby has its own Durable Object. Keep all edits between the storage
// read and write synchronous so concurrent joins cannot overwrite one another.
export async function handleRoom(storage,{data,id,member}){
  const {op,snapshot}=data;
  let room=await storage.get('board');
  if(room && room.expires<=Date.now())return error(410,'spyExpired');
  if(!room){
    if(op!=='create')return error(404,'spyExpired');
    room={expires:Date.now()+12*3600000,started:false,seats:[],snapshot:prepare(snapshot)};
    await Promise.all([storage.put('board',room),storage.setAlarm(room.expires)]);
  }
  const seats=room.seats;
  const seat=seats.find(s=>member?s.member===member:s.key===data.key);
  const host=()=>Response.json({id,until:room.expires,started:room.started,
    seats:seats.map(publicSeat),rev:room.snapshot.rev});
  switch(op){
    case 'watch':return participant(room,seat);
    case 'join':{
      if(seat)return participant(room,seat);
      if(seats.length>=64)return error(409,'roomFull');
      const name=typeof data.name==='string'?data.name.trim().normalize('NFC'):'';
      if(!name || name.length>24 || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name))return error(400,'badName');
      if(seats.some(s=>s.name.toLowerCase()===name.toLowerCase()))return error(409,'nameTaken');
      const joined={name,member,key:crypto.randomUUID(),team:null,spy:false};
      seats.push(joined);
      await storage.put('board',room);
      return participant(room,joined);
    }
    case 'leave':
      if(!seat)return error(403,'seatLost');
      seats.splice(seats.indexOf(seat),1);
      await storage.put('board',room);
      return Response.json({left:true});
    case 'create':
    case 'status':return host();
    case 'configure':
      if(room.started || snapshot.rev<=room.snapshot.rev)return error(409,'stale');
      room.snapshot=prepare(snapshot);
      for(const s of seats){
        if(!Object.hasOwn(room.snapshot.targets,s.team)){s.team=null;s.spy=false;}
      }
      break;
    case 'publish':
      if(snapshot.rev>room.snapshot.rev)room.snapshot=prepare(snapshot);
      else return host();
      break;
    case 'assign':
      if(!seat || (room.started && seat.team))return error(409,'stale');
      if((data.team!==null && (typeof data.team!=='string' || !Object.hasOwn(room.snapshot.targets,data.team))) ||
         typeof data.spy!=='boolean' || (data.spy && (!data.team || room.started)))return error(400,'stale');
      seat.team=data.team;
      seat.spy=data.spy;
      break;
    case 'remove':
      if(!seat)return error(409,'stale');
      seats.splice(seats.indexOf(seat),1);
      break;
    case 'start':
      if(!seats.length || seats.some(s=>!s.team))
        return error(409,'roomNotReady');
      room.started=true;
      break;
    case 'close':
      await storage.deleteAll();
      return Response.json({closed:true});
    default:return error(400,'stale');
  }
  await storage.put('board',room);
  return host();
}
