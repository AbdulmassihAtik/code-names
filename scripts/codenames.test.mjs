import test from 'node:test';
import assert from 'node:assert/strict';
import {generate, recommended, maximum, sizes, teams, difficulties} from '../dist/games/codenames/generator.mjs';
import {groups} from '../dist/games/codenames/words.mjs';
import {fresh, reduce, restore, view, boardAt} from '../dist/games/codenames/game.mjs';

const config = {size:6,count:4,seed:'ليلة-Ä',difficulty:'normal',target:7};
test('bilingual bank and board constraints across every legal setting',()=>{
  for(const lang of ['de','ar']){
    const words=groups.flat().map(c=>c[lang]);
    assert.ok(words.every(w=>w && w.trim()===w));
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
      assert.equal(clean,{easy:7,normal:4,hard:0}[difficulty]);
      assert.equal(contested,difficulty==='hard'?6:0);
    }
  }
});

test('average overlap stays below 7% over consecutive seeds',()=>{
  for(const size of sizes){
    let previous=new Set(), shared=0;
    for(let i=0;i<=1000;i++){
      const {cards}=generate({...config,size,target:recommended(size,4),seed:String(i)});
      shared+=cards.filter(c=>previous.has(c.de)).length;
      previous=new Set(cards.map(c=>c.de));
    }
    assert.ok(shared/1000 < size**2*.07);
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
  const {cards}=generate({size:4,count:3,difficulty:'normal',seed:'test',target:4});
  assert.equal(cards.map(c=>c.de+':'+c.role).join(' '),
    'Zaun:B Foto:G Laden:R Rabe:R Fliege:N Teich:B Zeitung:G Squash:B Fokus:G Pistazie:R Birne:N Zahn:G Faden:X Schwan:R Rasen:B Nebel:N');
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
