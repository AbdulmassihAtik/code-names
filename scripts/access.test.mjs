import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.mjs';

const origin = 'https://games.example';
function setup() {
  const served = [], attempts = [];
  const env = {
    SITE_PIN: '654321', // Test fixture only; never used by deployed code.
    SESSION_SECRET: 'test-only-signing-key-with-at-least-32-characters',
    ASSETS: {fetch: async request => { served.push(new URL(request.url).pathname); return new Response('asset'); }},
    LOGIN_RATE_LIMITER: {limit: async ({key}) => { attempts.push(key); return {success: true}; }},
  };
  const request = (path, options = {}) => worker.fetch(new Request(origin + path, options), env);
  const login = (pin = env.SITE_PIN, next = '/') => request('/auth/login', {
    method: 'POST', headers: {Origin: origin, 'CF-Connecting-IP': '192.0.2.1'}, body: new URLSearchParams({pin, next}),
  });
  return {env, request, login, served, attempts};
}

test('all pages, future games, and game assets require access; login dependencies are public', async () => {
  const {request, served} = setup();
  for (const path of ['/', '/index.html', '/games/codenames/', '/games/codenames/boards.mjs', '/games/future/', '/catalog.mjs', '/shared/placeholder.mjs', '/shared/design.mjs', '/access/../library.mjs']) {
    const response = await request(path);
    assert.equal(response.status, 303, path);
    assert.match(response.headers.get('Location'), /^\/access\/\?next=/);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  }
  assert.equal(served.length, 0);
  for (const path of ['/access/', '/access/access.mjs', '/access/strings.mjs', '/shared/i18n.mjs', '/shared/base.css', '/shared/arabic.woff']) assert.equal((await request(path)).status, 200);
});

test('login issues secure cookie, preserves deep link, and permits assets', async () => {
  const {request, login, attempts} = setup();
  const result = await login(undefined, '/games/codenames/?view=display');
  assert.equal(result.status, 303);
  assert.equal(result.headers.get('Location'), '/games/codenames/?view=display');
  const cookie = result.headers.get('Set-Cookie');
  for (const flag of ['__Host-site-access=', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=604800']) assert.ok(cookie.includes(flag));
  assert.deepEqual(attempts, ['192.0.2.1']);
  const response = await request('/games/codenames/boards.mjs', {headers: {Cookie: cookie.split(';')[0]}});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
});

test('invalid PIN, method, origin, oversized input and rate limit cannot issue access', async () => {
  const {env, request, login, served} = setup();
  assert.equal((await login('000000')).status, 401);
  assert.equal((await request('/auth/login')).status, 405);
  assert.equal((await request('/auth/login', {method: 'POST', headers: {Origin: 'https://other.example'}})).status, 403);
  assert.equal((await request('/auth/login', {method: 'POST'})).status, 403);
  assert.equal((await login('1'.repeat(2000))).status, 413);
  env.LOGIN_RATE_LIMITER.limit = async () => ({success: false});
  const limited = await login();
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
  assert.equal(limited.headers.get('Set-Cookie'), null);
  assert.equal(served.length, 0);
});

test('forged, expired, duplicate cookies and changed secrets invalidate access', async () => {
  const {env, request, login} = setup();
  const cookie = (await login()).headers.get('Set-Cookie').split(';')[0];
  const check = value => request('/', {headers: {Cookie: value}});
  for (const value of ['loggedIn=true', cookie.slice(0, -1) + (cookie.endsWith('0') ? '1' : '0'), cookie.replace(/=\d+\./, '=1000000000.'), cookie + '; ' + cookie]) assert.equal((await check(value)).status, 303);
  env.SITE_PIN = '123456';
  assert.equal((await check(cookie)).status, 303);
  env.SITE_PIN = '654321';
  env.SESSION_SECRET += 'rotated';
  assert.equal((await check(cookie)).status, 303);
});

test('return destinations cannot escape the site or loop through auth', async () => {
  const {login, request} = setup();
  for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', '/\nevil.example', '/auth/logout', '/access/', '/games/../auth/login', '/.//evil.example', '/..//evil.example', '/a/..//evil.example', '/%2e//evil.example', '/..//auth/logout', '/.//access/']) {
    assert.equal((await login(undefined, next)).headers.get('Location'), '/', next);
    const response = await request('/auth/login', {method: 'POST', headers: {Origin: origin, Accept: 'application/json'}, body: new URLSearchParams({pin: '654321', next})});
    assert.deepEqual(await response.json(), {next: '/'}, next);
  }
});

test('IPv6 addresses share a canonical /64 attempt budget', async () => {
  const {request, attempts} = setup();
  for (const ip of ['2001:db8:abcd:12::1', '2001:0db8:abcd:0012:ffff:ffff:ffff:ffff', '2001:db8:abcd:13::1', '::1', '0:0:0:0:0:0:0:2']) {
    await request('/auth/login', {method: 'POST', headers: {Origin: origin, 'CF-Connecting-IP': ip}, body: new URLSearchParams({pin: '000000'})});
  }
  assert.equal(attempts[0], 'ipv6:2001:db8:abcd:12/64');
  assert.equal(attempts[0], attempts[1]);
  assert.notEqual(attempts[0], attempts[2]);
  assert.equal(attempts[3], attempts[4]);
});

test('signed sessions tolerate small issuing-clock skew but still expire', async () => {
  const {login, request} = setup();
  const realNow = Date.now;
  const now = realNow();
  try {
    Date.now = () => now + 30_000;
    const cookie = (await login()).headers.get('Set-Cookie').split(';')[0];
    Date.now = () => now;
    assert.equal((await request('/', {headers: {Cookie: cookie}})).status, 200);
    Date.now = () => now - 120_000;
    assert.equal((await request('/', {headers: {Cookie: cookie}})).status, 303);
    Date.now = () => now + (7 * 86400 + 31) * 1000;
    assert.equal((await request('/', {headers: {Cookie: cookie}})).status, 303);
  } finally { Date.now = realNow; }
});

test('native form errors provide bilingual feedback and a retry link; API errors remain JSON', async () => {
  const {login, request, env} = setup();
  for (const limited of [false, true]) {
    env.LOGIN_RATE_LIMITER.limit = async () => ({success: !limited});
    const native = await login('000000');
    assert.equal(native.status, limited ? 429 : 401);
    assert.match(native.headers.get('Content-Type'), /text\/html/);
    const html = await native.text();
    assert.match(html, /lang="de"/);
    assert.match(html, /href="\/access\/"/);
    assert.ok(!html.includes('000000'));
    const api = await request('/auth/login', {method: 'POST', headers: {Origin: origin, Accept: 'application/json'}, body: new URLSearchParams({pin: '000000'})});
    assert.deepEqual(await api.json(), {error: limited ? 'limited' : 'incorrect'});
  }
});

test('invalid secret types and misleading content types fail closed', async () => {
  const {env, request} = setup();
  const headers = {Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded-evil'};
  assert.equal((await request('/auth/login', {method: 'POST', headers, body: 'pin=654321'})).status, 415);
  env.SESSION_SECRET = ' '.repeat(40);
  assert.equal((await request('/')).status, 503);
  env.SESSION_SECRET = 'test-only-signing-key-with-at-least-32-characters';
  env.SITE_PIN = 654321;
  assert.equal((await request('/')).status, 503);
});

test('logout is same-origin POST only and clears the cookie', async () => {
  const {request} = setup();
  assert.equal((await request('/auth/logout')).status, 405);
  assert.equal((await request('/auth/logout', {method: 'POST'})).status, 403);
  const response = await request('/auth/logout', {method: 'POST', headers: {Origin: origin}});
  assert.equal(response.status, 303);
  assert.match(response.headers.get('Set-Cookie'), /Max-Age=0/);
});

test('missing configuration and infrastructure failures fail closed', async () => {
  for (const name of ['SITE_PIN', 'SESSION_SECRET', 'LOGIN_RATE_LIMITER', 'ASSETS']) {
    const {env, request, served} = setup();
    delete env[name];
    const response = await request('/');
    assert.equal(response.status, 503);
    assert.ok(!(await response.text()).includes(name));
    env.ACCESS_DIAGNOSTICS = 'enabled';
    assert.ok((await (await request('/')).text()).endsWith(name + ' missing'));
    assert.equal(served.length, 0);
  }
  const {env, login} = setup();
  env.LOGIN_RATE_LIMITER.limit = async () => { throw new Error('unavailable'); };
  assert.equal((await login()).status, 503);
});

test('preview configuration errors never echo secret values', async () => {
  const {env, request} = setup();
  env.ACCESS_DIAGNOSTICS = 'enabled';
  env.SITE_PIN = 'bad-pin';
  env.SESSION_SECRET = 'short-secret';
  const response = await request('/');
  assert.equal(response.status, 503);
  const body = await response.text();
  assert.ok(body.endsWith('SITE_PIN invalid\nSESSION_SECRET invalid'));
  assert.ok(!body.includes(env.SITE_PIN) && !body.includes(env.SESSION_SECRET));
});

test('deployment routes every asset through the Worker and configures rate limiting', () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  assert.equal(config.vars?.ACCESS_DIAGNOSTICS, undefined);
  assert.equal(config.previews.vars.ACCESS_DIAGNOSTICS, 'enabled');
  assert.equal(config.main, 'worker/index.mjs');
  assert.equal(config.assets.run_worker_first, true);
  assert.equal(config.assets.binding, 'ASSETS');
  assert.equal(config.ratelimits[0].name, 'LOGIN_RATE_LIMITER');
  assert.deepEqual(config.ratelimits[0].simple, {limit: 5, period: 60});
  const preview = config.previews.ratelimits.find(binding => binding.name === 'LOGIN_RATE_LIMITER');
  assert.deepEqual(preview.simple, config.ratelimits[0].simple);
  assert.ok(preview.namespace_id);
  assert.notEqual(preview.namespace_id, config.ratelimits[0].namespace_id);
});

test('JSON login sets the cookie without fetching the protected destination', async () => {
  const {request, served} = setup();
  const response = await request('/auth/login', {method: 'POST', headers: {Origin: origin, Accept: 'application/json'}, body: new URLSearchParams({pin: '654321', next: '/games/memory/'})});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {next: '/games/memory/'});
  assert.ok(response.headers.get('Set-Cookie'));
  assert.equal(served.length, 0);
});

test('HTTPS and browser security headers protect login without breaking game scripts', async () => {
  const {env, request} = setup();
  const insecure = await worker.fetch(new Request('http://games.example/games/memory/'), env);
  assert.equal(insecure.status, 308);
  assert.equal(insecure.headers.get('Location'), origin + '/games/memory/');
  const login = await request('/access/');
  assert.equal(login.headers.get('Strict-Transport-Security'), 'max-age=31536000');
  assert.match(login.headers.get('Content-Security-Policy'), /default-src 'self'/);
  assert.equal(login.headers.get('X-Frame-Options'), 'DENY');
  const gate = await request('/');
  assert.match(gate.headers.get('Content-Security-Policy'), /form-action 'self'/);
});

async function roomStorage(env){
  const {SpyBoard}=await import('../worker/spy.mjs');
  const rooms=new Map();
  env.SPY_BOARDS={
    idFromName:id=>id,
    get(id){
      if(!rooms.has(id)){
        const records=new Map();
        const room=new SpyBoard({storage:{
          get:key=>records.get(key),put:(key,value)=>records.set(key,value),
          setAlarm:()=>{},deleteAll:()=>records.clear()
        }});
        rooms.set(id,{records,fetch:(url,init)=>room.fetch(new Request(url,init))});
      }
      return rooms.get(id);
    }
  };
  return rooms;
}

test('one invite gates cards on start and server assignments, with isolated guest credentials',async()=>{
  const {request,login,env}=setup();
  const rooms=await roomStorage(env);
  const path='/api/codenames/room';
  const cookie=(await login()).headers.get('Set-Cookie').split(';')[0];
  const host='1'.repeat(64),a='2'.repeat(64),b='3'.repeat(64),c='4'.repeat(64);
  const snapshot={index:5,config:{seed:'private',size:4,count:2,target:5,difficulty:'easy',edition:2},
    rev:0,reset:0,revealed:[],teamNames:{R:'Red',B:'Blue'}};
  let id;
  const send=(secret,op,body={},site=origin)=>request(path,{method:'POST',
    headers:{Origin:site,Cookie:cookie,'X-Room-Token':secret},body:JSON.stringify({id,op,...body})});
  const read=async(...args)=>{
    const response=await send(...args);
    assert.equal(response.status,200);
    return response.json();
  };
  assert.equal((await request(path,{method:'POST'})).status,401);
  assert.equal((await send(host,'create',{snapshot},'https://elsewhere.test')).status,403);
  assert.equal((await send(host,'create',{snapshot:{}})).status,400);
  ({id}=await read(host,'create',{snapshot}));
  assert.notEqual(id,host);
  for(const endpoint of ['spy','player']){
    assert.equal((await request('/api/codenames/'+endpoint+'?id='+id,{headers:{Cookie:cookie}})).status,404);
  }
  const first=await read(a,'join',{name:' Alice ',spy:true,team:'R'});
  assert.equal(first.me.spy,false);
  assert.equal(first.me.team,null);
  assert.equal(first.board,undefined);
  assert.deepEqual(await read(a,'join',{name:'another'}),first);
  assert.equal((await send(b,'join',{name:'alice'})).status,409);
  assert.equal((await send(b,'join',{name:'   '})).status,400);
  const second=await read(b,'join',{name:'Bob'});
  const status=await read(host,'status');
  assert.equal(status.seats.length,2);
  assert.ok(status.seats.every(seat=>!('member' in seat)));
  assert.equal((await send(host,'start')).status,409);
  const assign={key:first.me.key,team:'R',spy:true};
  for(const op of ['assign','remove','close','status','publish','start']){
    assert.equal((await send(b,op,{...assign,snapshot})).status,404);
  }
  assert.equal((await send(host,'assign',{...assign,team:'Y'})).status,400);
  await read(host,'assign',assign);
  await read(host,'assign',{key:second.me.key,team:'B',spy:false});
  assert.equal((await read(a,'watch')).board,undefined);
  await read(host,'start');
  const spy=await read(a,'watch');
  assert.ok(spy.board.cards.every(card=>card.role));
  const player=await read(b,'watch',{...assign,started:true});
  assert.ok(player.board.cards.every(card=>!('role' in card)));
  assert.ok(!JSON.stringify(player).includes('private'));
  assert.equal(player.seats,undefined);
  assert.equal((await send(host,'assign',{...assign,spy:false})).status,409);
  const late=await read(c,'join',{name:'Charlie'});
  assert.equal(late.board,undefined);
  assert.equal((await send(host,'assign',{key:late.me.key,team:'R',spy:true})).status,400);
  assert.equal((await send(host,'configure',{snapshot:{...snapshot,rev:1}})).status,409);
  await read(host,'assign',{key:late.me.key,team:'R',spy:false});
  await read(host,'publish',{snapshot:{...snapshot,rev:1,revealed:[1],timer:{ms:30000,running:false}}});
  await read(host,'publish',{snapshot});
  const board=(await read(c,'watch')).board;
  assert.deepEqual(board.timer,{ms:30000,running:false});
  assert.equal(board.cards[1].role,spy.board.cards[1].role);
  assert.equal(board.cards.filter(card=>card.role).length,1);
  await read(host,'remove',{key:first.me.key});
  assert.equal((await send(a,'watch')).status,403);
  await read(c,'leave');
  assert.equal((await send(c,'watch')).status,403);
  rooms.get('room:'+id).records.get('board').expires=Date.now()-1;
  assert.equal((await send(b,'watch')).status,410);
  const other='5'.repeat(64);
  ({id}=await read(other,'create',{snapshot:{...snapshot,index:0,config:undefined}}));
  const guest=await read(b,'join',{name:'Bob'});
  await read(other,'assign',{key:guest.me.key,team:'Y',spy:true});
  const adjusted=await read(other,'configure',{snapshot:{...snapshot,rev:1}});
  assert.equal(adjusted.id,id);
  assert.deepEqual(adjusted.seats,[guest.me]);
  assert.equal((await send(other,'start')).status,409);
  await read(other,'close');
  assert.equal((await send(b,'watch')).status,404);
});

test('spy links require login and only the host token can publish to its board', async () => {
  const {request,login,env}=setup();
  const path='/api/codenames/spy';
  assert.equal((await request(path)).status,401);
  assert.equal((await request(path,{method:'POST'})).status,401);
  const cookie=(await login()).headers.get('Set-Cookie').split(';')[0];
  const rooms=await roomStorage(env);
  const secret=crypto.randomUUID().replaceAll('-','').repeat(2);
  const snapshot={index:0,rev:4,reset:0,revealed:[2],teamNames:{R:'Rot',B:'البحر'}};
  const post=(data,token=secret,site=origin)=>request(path,{
    method:'POST',headers:{Origin:site,Cookie:cookie,'X-Spy-Host':token},body:JSON.stringify(data)
  });
  assert.equal((await post(snapshot,secret,'https://other.example')).status,403);
  assert.equal((await post({...snapshot,revealed:[36]})).status,400);
  for(const timer of [null,{ms:-1,running:false},{ms:250.5,running:true},{ms:1000,running:'yes'}]){
    assert.equal((await post({...snapshot,timer})).status,400);
  }
  for(const teamNames of [{N:'invalid'},{X:'invalid'},{R:3},{B:' '},{G:'a'.repeat(21)}]){
    assert.equal((await post({...snapshot,teamNames})).status,400);
  }
  const settings={seed:'game',size:6,count:4,target:7,difficulty:'normal'};
  for(const invalid of [{edition:3},{edition:'2'},{edition:null},{seed:' game'},{seed:'game '},{sequential:1},{sequential:true,target:8}]){
    assert.equal((await post({...snapshot,index:5,config:{...settings,...invalid}})).status,400);
  }
  for(const edition of [undefined,1,2]){
    const other=crypto.randomUUID().replaceAll('-','').repeat(2);
    const {playerId}=await (await post({...snapshot,index:5,config:{...settings,edition}},other)).json();
    const player=await readPlayer(playerId);
    assert.deepEqual(Object.keys(player).sort(),['cards','rev','size','teamNames']);
    assert.equal(player.cards.length,36);
    player.cards.forEach((card,i)=>assert.deepEqual(Object.keys(card).sort(),i===2?['ar','de','role']:['ar','de']));
  }
  async function readPlayer(id){
    return (await request('/api/codenames/player?id='+id,{headers:{Cookie:cookie}})).json();
  }
  const sequential={...settings,edition:2,sequential:true};
  const shared=await (await post({...snapshot,index:5,config:sequential},crypto.randomUUID().replaceAll('-','').repeat(2))).json();
  const spy=await (await request(path+'?id='+shared.id,{headers:{Cookie:cookie}})).json();
  assert.deepEqual(spy.config,sequential);
  const {boardAt}=await import('../dist/games/codenames/game.mjs');
  const expected=boardAt(spy,spy.index).cards.map(({ar,de,role},i)=>i===2?{ar,de,role}:{ar,de});
  assert.deepEqual((await readPlayer(shared.playerId)).cards,expected);
  const {id,playerId}=await (await post(snapshot)).json();
  const playerPath='/api/codenames/player?id='+playerId;
  assert.match(playerId,/^[a-f0-9]{64}$/);
  assert.notEqual(playerId,id);
  assert.equal((await request(playerPath)).status,401);
  const denied=await request(playerPath,{method:'POST',headers:{Cookie:cookie}});
  assert.equal(denied.status,405);
  assert.equal(denied.headers.get('Allow'),'GET');
  for(const suffix of ['','?id=bad','?id='+id]){
    assert.equal((await request('/api/codenames/player'+suffix,{headers:{Cookie:cookie}})).status,suffix.endsWith(id)?404:400);
  }
  assert.equal((await request(path+'?id='+playerId,{headers:{Cookie:cookie}})).status,404);
  const player=await readPlayer(playerId);
  assert.deepEqual(player.cards[0],{ar:'ريشة',de:'Feder'});
  assert.equal(player.cards[2].role,'G');
  assert.match(id,/^[a-f0-9]{64}$/);
  assert.notEqual(id,secret);
  const read=()=>request(path+'?id='+id,{headers:{Cookie:cookie}});
  assert.equal((await request(path+'?id='+id)).status,401);
  assert.deepEqual(await (await read()).json(),snapshot);
  // Simulate an existing spy room getting its first player link on a stale retry.
  const expires=Date.now()+60000;
  rooms.get(id).records.get('board').expires=expires;
  rooms.delete('player:'+playerId);
  await post({...snapshot,rev:3,revealed:[]});
  assert.equal(rooms.get('player:'+playerId).records.get('board').expires,expires);
  assert.deepEqual(await readPlayer(playerId),player);
  await post({...snapshot,rev:5,revealed:[]},id);
  assert.deepEqual(await readPlayer(playerId),player);
  assert.deepEqual(await (await read()).json(),snapshot);
  await post({...snapshot,rev:5,teamNames:{G:'Green'}});
  assert.deepEqual((await readPlayer(playerId)).teamNames,{G:'Green'});
  const reset={index:0,rev:6,reset:6,revealed:[]};
  assert.equal((await (await post(reset)).json()).playerId,playerId);
  assert.ok(!('teamNames' in await readPlayer(playerId)));
  assert.ok((await readPlayer(playerId)).cards.every(card=>!('role' in card)));
  assert.deepEqual(await (await read()).json(),reset);
  const timer={ms:45000,running:false};
  await post({...reset,rev:7,timer});
  assert.deepEqual((await readPlayer(playerId)).timer,timer);
  assert.deepEqual((await (await read()).json()).timer,timer);
  await post({...reset,rev:8,timer:{...timer,running:true,extra:'discard'}});
  for(const key of [id,'player:'+playerId]){
    rooms.get(key).records.get('board').snapshot.timer.at-=10000;
  }
  for(const result of [await readPlayer(playerId),await (await read()).json()]){
    assert.deepEqual(Object.keys(result.timer).sort(),['ms','running']);
    assert.equal(result.timer.running,true);
    assert.ok(result.timer.ms>0 && result.timer.ms<=35000);
  }
  const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
  for(const scope of [config,config.previews]){
    assert.ok(scope.durable_objects.bindings.some(b=>b.name==='SPY_BOARDS' && b.class_name==='SpyBoard'));
  }
});

test('expired spy boards reject even same-revision updates before alarm cleanup', async () => {
  const {SpyBoard}=await import('../worker/spy.mjs');
  const snapshot={index:0,rev:4,reset:0,revealed:[2]};
  const room=new SpyBoard({storage:{get:async()=>({snapshot,expires:Date.now()-1})}});
  const url='https://spy.internal/';
  assert.equal((await room.fetch(new Request(url))).status,404);
  for(const rev of [4,5]){
    const request=new Request(url,{method:'POST',body:JSON.stringify({...snapshot,rev})});
    assert.equal((await room.fetch(request)).status,410);
  }
});
