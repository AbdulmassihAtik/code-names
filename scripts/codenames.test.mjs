import test from 'node:test';
import assert from 'node:assert/strict';
import {generate, recommended, maximum, sizes, teams, difficulties} from '../dist/games/codenames/generator.mjs';
import {boards} from '../dist/games/codenames/boards.mjs';
import {groups, subjects} from '../dist/games/codenames/words.mjs';
import {fresh, reduce, restore, view, boardAt} from '../dist/games/codenames/game.mjs';
import {remaining,changeTimer} from '../dist/games/codenames/timer.mjs';

test('timer adjustments preserve fractional seconds and stop at zero without changing turns',()=>{
  assert.equal(remaining(),30000);
  const start=changeTimer(undefined,'toggle',1000);
  const extended=changeTimer(start,'add',4250);
  assert.equal(remaining(extended,5000),41000);
  const paused=changeTimer(extended,'toggle',5500);
  assert.equal(remaining(paused,90000),40500);
  const reduced=changeTimer(paused,'subtract',91000);
  assert.equal(remaining(reduced,92000),25500);
  const resumed=changeTimer(reduced,'toggle',93000);
  assert.equal(remaining(resumed,120000),0);
  assert.deepEqual(changeTimer(resumed,'add',120000),{ms:15000,at:0});
  assert.deepEqual(changeTimer(resumed,'toggle',120000),{ms:30000,at:120000});
  assert.deepEqual(changeTimer(resumed,'subtract',110000),{ms:0,at:0});
  assert.deepEqual(changeTimer(resumed,'reset',95000),{ms:30000,at:0});
});

test('timers persist per board, survive undo and clear on reset or replacement',()=>{
  const first=reduce(fresh(),{type:'reveal',id:0});
  const timed=reduce(first,{type:'timer',command:'toggle',now:1000});
  assert.equal(timed.rev,first.rev+1);
  assert.deepEqual(timed.logs,first.logs);
  assert.deepEqual(restore(JSON.stringify(timed)),timed);
  assert.deepEqual(reduce(timed,{type:'undo'}).timers,timed.timers);
  assert.equal(reduce(timed,{type:'reset'}).timers[0],undefined);
  const other=reduce(timed,{type:'switch',index:1});
  assert.equal(remaining(other.timers[1]),30000);
  const generated=reduce(other,{type:'generate',config});
  const custom=reduce(generated,{type:'timer',command:'add'});
  const replacement=reduce(custom,{type:'generate',config:{...config,seed:'another'}});
  assert.deepEqual(replacement.timers,timed.timers);
  const damaged=restore(JSON.stringify({...timed,timers:{0:{ms:-1,at:0}}}));
  assert.equal(damaged.timers[0],undefined);
  assert.deepEqual(damaged.logs,first.logs);
});

const config = {size:6,count:4,seed:'ليلة-Ä',difficulty:'normal',target:7};
test('bilingual bank and board constraints across every legal setting',()=>{
  for(const lang of ['de','ar']){
    const words=groups.flat().map(c=>c[lang]);
    assert.ok(words.every(w=>/^\p{L}[\p{L}\p{M}]*$/u.test(w)));
    const normalized=words.map(w=>w.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase());
    assert.equal(new Set(normalized).size, words.length);
    assert.equal(new Set(words).size, words.length);
  }
  for(const size of sizes) for(const count of [2,3,4]) for(const difficulty of difficulties){
    assert.ok(recommended(size,count)<=maximum(size,count));
    for(let target=2; target<=maximum(size,count); target++){
      const options={...config,size,count,difficulty,target};
      const board=generate(options);
      assert.deepEqual(board,generate(options));
      const {cards}=board;
      assert.equal(cards.length,size**2);
      assert.equal(new Set(cards.map(c=>c.de)).size,cards.length);
      const total=role=>cards.filter(c=>c.role===role).length;
      teams.forEach((role,i)=>assert.equal(total(role),i<count?target:0));
      assert.equal(total('X'),1);
      assert.ok(total('N')>=1);
    }
  }
});

test('sequential deals reserve a trap and neutral while giving earlier teams extra words',()=>{
  for(const size of sizes)for(const count of [2,3,4])for(const difficulty of difficulties){
    const max=maximum(size,count,true);
    assert.ok(max>=2 && recommended(size,count,true)<=max);
    const options={...config,sequential:true,size,count,difficulty};
    assert.throws(()=>generate({...options,target:max+1}),RangeError);
    for(let target=2;target<=max;target++){
      const {cards}=generate({...options,target});
      const total=role=>cards.filter(c=>c.role===role).length;
      assert.equal(cards.length,size**2);
      assert.equal(total('X'),1);
      assert.ok(total('N')>=1);
      teams.forEach((role,i)=>assert.equal(total(role),i<count?target+count-1-i:0));
    }
  }
});

test('sequential reveals win immediately at each individual target and undo reopens play',()=>{
  const options={...config,sequential:true,size:4,target:2};
  const start=reduce(fresh(),{type:'generate',config:options});
  const board=boardAt(start);
  const ids=role=>board.cards.flatMap((card,i)=>card.role===role?[i]:[]);
  const reveal=(s,id)=>reduce(s,{type:'reveal',id});
  const result=s=>view(board,s.logs[s.active]);
  const trap=reveal(start,ids('X')[0]);
  assert.equal(reduce(trap,{type:'trap',teams:['B']}),trap);
  assert.equal(reduce(trap,{type:'end'}),trap);
  for(const role of teams){
    const cards=ids(role);
    const last=cards.pop();
    const before=cards.reduce(reveal,trap);
    assert.equal(result(before).done,false);
    const won=reveal(before,last);
    assert.deepEqual(result(restore(JSON.stringify(won))).winners,[role]);
    assert.equal(reveal(won,ids('N')[0]),won);
    assert.deepEqual(result(reduce(won,{type:'undo'})),result(before));
  }
  assert.equal(reduce(start,{type:'generate',config:options}),start);
  const regular=reduce(start,{type:'generate',config:{...options,sequential:false}});
  assert.ok(!boardAt(regular).sequential);
  assert.equal(view(boardAt(regular),[{type:'end'}]).turn,2);
});

test('difficulty changes clean and contested associations equally for each team',()=>{
  for(const count of [2,3,4]) for(const difficulty of difficulties){
    const {cards}=generate({...config,count,difficulty});
    for(const team of teams.slice(0,count)){
      let clean=0, contested=0;
      for(const group of groups){
        const members=cards.filter(c=>group.some(w=>w.de===c.de));
        const own=members.filter(c=>c.role===team).length;
        if(own>=2 && own===members.length) clean+=own;
        if(own && own<members.length) contested+=own;
      }
      assert.equal(clean,{easy:7,normal:6,hard:0}[difficulty]);
      assert.equal(contested,difficulty==='hard'?6:0);
    }
  }
});

test('overlap stays close to the expectation for the curated bank',()=>{
  const bankSize=groups.flat().length;
  for(const size of sizes){
    let previous=new Set(), shared=0;
    for(let i=0;i<=1000;i++){
      const {cards}=generate({...config,size,target:recommended(size,4),seed:String(i)});
      shared+=cards.filter(c=>previous.has(c.de)).length;
      previous=new Set(cards.map(c=>c.de));
    }
    const expected=size**4/bankSize;
    assert.ok(shared/1000 < expected*1.25);
  }
});

test('restore, switch, reset, traps and zero-score ties respect the active teams',()=>{
  const legacy=reduce(fresh(),{type:'reveal',id:0});
  assert.deepEqual(restore(JSON.stringify(legacy)),legacy);
  for(const count of [2,3,4]){
    let s=reduce(legacy,{type:'generate',config:{...config,count}});
    const board=boardAt(s), active=teams.slice(0,count);
    s=reduce(s,{type:'reveal',id:board.cards.findIndex(c=>c.role==='X')});
    s=reduce(s,{type:'trap',teams});
    s=reduce(s,{type:'end'});
    assert.deepEqual(view(board,s.logs[s.active]).restricted,active);
    assert.deepEqual(restore(JSON.stringify(s)),s);
    assert.deepEqual(reduce(s,{type:'switch',index:0}).logs[0],legacy.logs[0]);
    for(let i=1;i<board.limit;i++) s=reduce(s,{type:'end'});
    assert.deepEqual(view(board,s.logs[s.active]).winners,active);
    assert.equal(reduce(s,{type:'reset'}).logs[s.active].length,0);
    assert.equal(reduce(s,{type:'generate',config:{...config,target:100}}),s);
  }
});

test('version 1 seed fixture protects saved card positions and roles',()=>{
  const saved={index:boards.length,config:{size:4,count:3,difficulty:'normal',seed:'test',target:4}};
  const {cards}=boardAt(saved,saved.index);
  assert.equal(cards.map(c=>c.de+':'+c.role).join(' '),
    'Zaun:B Foto:G Laden:R Rabe:R Fliege:N Teich:B Zeitung:G Squash:B Fokus:G Pistazie:R Birne:N Zahn:G Faden:X Schwan:R Rasen:B Nebel:N');
});

test('new boards and spy snapshots use the new bank while unversioned games keep their words',()=>{
  const options={size:4,count:3,difficulty:'normal',seed:'test',target:4};
  const created=reduce(fresh(),{type:'generate',config:options});
  assert.equal(created.config.edition,2);
  const current=boardAt(created);
  assert.deepEqual(boardAt({config:created.config},5),current);
  assert.deepEqual(boardAt(restore(JSON.stringify(created))),current);
  assert.equal(current.cards.map(c=>c.de+':'+c.role).join(' '),
    'Delfin:B Schrank:N Krone:N Turm:R Ufer:B Sicht:R Laterne:G Pilot:G Kerze:G Socke:G Uhr:R Burg:R Brücke:B Mund:B Mehl:N Samen:X');
  const old=restore(JSON.stringify({...created,config:options}));
  assert.deepEqual(boardAt(old),generate({...options,edition:1}));
  assert.notDeepEqual(boardAt(old),current);
});

test('each subject contributes before another is repeated, including on large boards',()=>{
  const topic=new Map(subjects.flatMap((rows,i)=>rows.flat().map(c=>[c.de,i])));
  assert.ok(subjects.every(rows=>rows.length>=Math.ceil(64/subjects.length)));
  assert.ok(groups.every(group=>group.length>=3));
  for(const difficulty of difficulties){
    for(let i=0;i<100;i++){
      const board=generate({...config,difficulty,seed:String(i)});
      const words=new Set(board.cards.map(c=>c.de));
      const deals=subjects.map(rows=>rows.filter(group=>group.some(c=>words.has(c.de))).length);
      assert.ok(Math.max(...deals)-Math.min(...deals)<=1);
      assert.equal(new Set(board.cards.map(c=>topic.get(c.de))).size,subjects.length);
    }
  }
});

test('small quotas still offer three different layouts and balanced scoring',()=>{
  for(const target of [2,4]){
    const layouts=difficulties.map(difficulty=>generate({...config,target,difficulty}));
    assert.equal(new Set(layouts.map(b=>JSON.stringify(b.cards))).size,3);
    for(const board of layouts){
      const reveals=board.cards.flatMap((c,id)=>c.role==='B'?[{type:'reveal',id}]:[]);
      const result=view(board,[...reveals,reveals[0],{type:'end'}]);
      assert.equal(result.scores.B,target);
      assert.deepEqual(result.winners,['B']);
    }
  }
});

test('reject invalid settings and preserve original progress through replacements',()=>{
  const legacy=reduce(fresh(),{type:'reveal',id:2});
  const generated=reduce(legacy,{type:'generate',config});
  const played=reduce(generated,{type:'reveal',id:1});
  assert.deepEqual(reduce(played,{type:'undo'}).logs,generated.logs);
  const next=reduce(played,{type:'generate',config:{...config,seed:'another'}});
  assert.deepEqual(next.logs,generated.logs);
  for(const invalid of [{seed:''},{seed:' a'},{target:2.5},{seed:' '},{seed:'x'.repeat(49)},{target:0},{count:5},{size:3},{difficulty:'other'}]){
    assert.equal(reduce(played,{type:'generate',config:{...config,...invalid}}),played);
  }
});

test('damaged custom data cannot erase the original five logs',()=>{
  const legacy=reduce(fresh(),{type:'reveal',id:0});
  const generated=reduce(legacy,{type:'generate',config});
  for(const broken of [{...generated,config:{}},{...generated,logs:[...legacy.logs,[{type:'reveal',id:36}]]}]){
    const recovered=restore(JSON.stringify(broken));
    assert.deepEqual(recovered.logs,legacy.logs);
    assert.equal(recovered.active,0);
  }
});

test('hard boards distribute related words across all opponents',()=>{
  const {cards}=generate({...config,size:8,target:12,difficulty:'hard'});
  for(const team of teams){
    const rivals=new Set();
    for(const group of groups){
      const members=cards.filter(c=>group.some(w=>w.de===c.de));
      if(members.filter(c=>c.role===team).length===2)
        rivals.add(members.find(c=>c.role!==team).role);
    }
    assert.equal(rivals.size,3);
  }
  assert.deepEqual(generate(config),generate({...config,seed:config.seed.normalize('NFD')}));
});

test('reject inactive trap teams, invalid indices and missing custom logs',()=>{
  const s=reduce(fresh(),{type:'generate',config:{...config,count:2,size:4}});
  for(const log of [[{type:'trap',teams:['G']}],[{type:'reveal',id:16}]]){
    assert.equal(restore(JSON.stringify({...s,logs:[...fresh().logs,log]})).active,0);
  }
  assert.equal(restore(JSON.stringify({...s,logs:fresh().logs})).active,0);
});

test('unchanged setup keeps an unplayed custom board and switches back without replacement',()=>{
  const action={type:'generate',config};
  const custom=reduce(fresh(),action);
  assert.equal(reduce(custom,action),custom);
  const original=reduce(custom,{type:'switch',index:0});
  const back=reduce(original,action);
  assert.equal(back.active,boards.length);
  assert.equal(back.config,custom.config);
  assert.notEqual(reduce(custom,{...action,config:{...config,seed:'other'}}).config,custom.config);
});

test('host recovers rooms after expiry, save rollback and authentication failure',async t=>{
  const {openRoom,syncSpies}=await import('../dist/games/codenames/share.mjs');
  const storage=new Map();
  const saved=new Map(['localStorage','location','fetch'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  t.after(()=>{
    for(const [key,descriptor] of saved){
      if(descriptor) Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  });
  const mock=(name,value)=>Object.defineProperty(globalThis,name,{value,configurable:true});
  mock('localStorage',{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)});
  mock('location',{href:'https://example.test/games/codenames/'});
  const requests=[];
  mock('fetch',async (_,options)=>{
    requests.push(options.headers['X-Room-Token']);
    return requests.length===2 ? new Response(null,{status:410}) : Response.json({id:String(requests.length).padStart(64,'a'),until:Date.now()+60000,rev:0,started:false});
  });
  const game=fresh();
  await openRoom(game);
  await assert.rejects(openRoom(game),{code:'spyExpired'});
  const room=await openRoom(game);
  assert.match(room.id,/^a{63}3$/);
  assert.equal(requests[0],requests[1]);
  assert.notEqual(requests[1],requests[2]);
  const slot='asmaa.plus.codenames.spy.host.0';
  storage.set(slot,JSON.stringify({...JSON.parse(storage.get(slot)),reset:10}));
  await openRoom(game);
  assert.notEqual(requests[2],requests[3]);
  await syncSpies({...game,rev:12},'reveal',assert.fail);
  await openRoom(game);
  assert.notEqual(requests[4],requests[5]);
  let status=401, calls=0;
  mock('fetch',async()=>{calls++;return new Response(null,{status});});
  let failure;
  await syncSpies({...game,rev:1},'rename',e=>{failure=e;});
  assert.equal(failure.status,401);
  assert.equal(calls,1);
  assert.ok(storage.has(slot));
  status=410;
  await syncSpies({...game,rev:2},'undo',()=>{});
  assert.equal(storage.has(slot),false);
  await syncSpies({...game,rev:3},'switch',assert.fail);
  assert.equal(calls,2);

  status=401;
  await assert.rejects(openRoom(game),{status:401});
  assert.equal(storage.has(slot),false);
  await syncSpies({...game,rev:1},'reveal',assert.fail);
  assert.equal(calls,3);
  storage.set(slot,JSON.stringify({token:'expired',until:1}));
  await syncSpies(game,'switch',assert.fail);
  assert.equal(storage.has(slot),false);

  const id='a'.repeat(64);
  for(const bad of [{},{id:42},{id:'bad'},{id}]){
    mock('fetch',async()=>Response.json(bad));
    await assert.rejects(openRoom(game),/Invalid room/);
    assert.equal(storage.has(slot),false);
  }
  mock('fetch',async()=>Response.json({id,until:Date.now()+60000}));
  await assert.rejects(openRoom(game,()=>false),/superseded/);
  assert.equal(storage.has(slot),false);
  await openRoom(game);
  let finish;
  mock('fetch',(_,options)=>JSON.parse(options.body).op==='close'?Response.json({closed:true}):new Promise(resolve=>{finish=resolve;}));
  const pending=syncSpies({...game,rev:1},'reveal',assert.fail);
  await syncSpies({...game,rev:2},'generate',assert.fail);
  finish(new Response(null,{status:401}));
  await pending;
  assert.equal(storage.has(slot),false);
});

test('team names persist across boards without affecting scores or undo history',()=>{
  const start=reduce(fresh(),{type:'reveal',id:0});
  const named=reduce(start,{type:'rename',names:{R:' Red ',B:'البحر',G:'Green',N:'invalid'}});
  assert.deepEqual(named.teamNames,{R:'Red',B:'البحر',G:'Green'});
  assert.equal(named.rev,start.rev+1);
  assert.deepEqual(named.logs,start.logs);
  assert.deepEqual(restore(JSON.stringify(named)),named);
  const undone=reduce(named,{type:'undo'});
  assert.deepEqual(undone.logs,fresh().logs);
  assert.deepEqual(undone.teamNames,named.teamNames);
  const custom=reduce(named,{type:'generate',config:{...config,count:2}});
  const cleared=reduce(custom,{type:'rename',names:{R:'   '}});
  assert.deepEqual(cleared.teamNames,{B:'البحر',G:'Green'});
  assert.deepEqual(reduce(cleared,{type:'switch',index:0}).logs,[...start.logs,[]]);
  assert.deepEqual(reduce(named,{type:'reset'}).teamNames,named.teamNames);
});
