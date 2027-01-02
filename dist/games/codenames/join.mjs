import {readLanguage,languageKey} from '../../shared/i18n.mjs';
import {translator} from './strings.mjs';
import {newToken,roomRequest} from './room-api.mjs';
import {sharedBoard} from './shared-board.mjs';

const language=readLanguage(),t=translator(language);
const id=location.hash.slice(1);
const slot='asmaa.plus.codenames.seat.'+id;
const $=key=>document.getElementById(key);
document.documentElement.dir=language==='ar'?'rtl':'ltr';
document.documentElement.lang=language;
document.title=t('room')+' · '+t('brand');
document.body.className='joining';
document.body.innerHTML=`<main class="join-panel">
  <div class="join-head"><strong>${t('brand')}</strong><button class="subtle" id="lang">${t('nextLanguage')}</button></div>
  <h1>${t('room')}</h1>
  <form hidden id="join">
    <label for="nickname">${t('yourName')}</label>
    <input dir="auto" id="nickname" autocomplete="nickname" required maxlength="24">
    <button class="primary">${t('joinRoom')}</button>
  </form>
  <section id="waiting" hidden>
    <bdi id="person"></bdi>
    <div id="assignment"></div>
    <button id="leave" class="quiet">${t('leaveRoom')}</button>
  </section>
  <p role="status" id="notice"></p>
</main>`;
$('lang').onclick=()=>{
  try{localStorage.setItem(languageKey,language==='ar'?'de':'ar');location.reload();}
  catch{$('notice').textContent=t('noSave');}
};
let token,board,pending=false,poll,stopped=false;
try{token=localStorage.getItem(slot);}catch{}
// Retry with the same credential if the join succeeded but the reply was lost.
const joinToken=token||newToken();
function remember(value){
  token=value;
  try{
    if(value)localStorage.setItem(slot,value);
    else localStorage.removeItem(slot);
  }catch{/* Keep the current seat for the life of this tab. */}
}

function show({me,teamNames,board:snapshot}){
  const team=me.team && (teamNames?.[me.team]||t(me.team));
  const role=t(me.spy?'spyRole':'playerRole');
  if(!snapshot){
    $('join').hidden=true;
    $('waiting').hidden=false;
    $('person').textContent=me.name;
    $('assignment').className=me.team||'';
    $('assignment').textContent=team?team+' · '+role:t('unassigned');
    $('notice').textContent=t(team?'waitStart':'waitTeam');
    return;
  }
  if(!board){
    board=sharedBoard({player:!me.spy,t,id:id+'.'+me.key});
    const scores=document.createElement('div');
    scores.id='room-scores';
    scores.className='room-teams';
    board.status.after(scores);
  }
  board.status.textContent=t(me.spy?'spyHint':'playerHint');
  if(!board.update(snapshot))return;
  document.querySelector('h1').textContent=[me.name,team,role].join(' · ');
  const scores=$('room-scores');
  scores.replaceChildren();
  for(const [k,target] of Object.entries(snapshot.targets)){
    const tag=document.createElement('span');
    tag.className=k;
    const n=snapshot.revealed.filter(i=>snapshot.cards[i].role===k).length;
    tag.textContent=(teamNames?.[k]||t(k))+' · '+n+'/'+target;
    scores.append(tag);
  }
}

function stop(message){
  clearTimeout(poll);
  stopped=true;
  remember(null);
  document.body.classList.remove('spy');
  document.body.classList.add('joining');
  document.body.innerHTML='<main class="join-panel"><h1></h1><p role="status"></p></main>';
  document.querySelector('h1').textContent=t('room');
  document.querySelector('p').textContent=t(message);
}
async function request(op,name){
  if(pending || stopped)return;
  clearTimeout(poll);
  pending=true;
  let delay=1200;
  const secret=token||joinToken;
  try{
    const result=await roomRequest(secret,{op,id,name});
    if(op==='leave'){remember(null);location.reload();return;}
    if(!token)remember(secret);
    show(result);
  }catch(error){
    if(error.status===401){location.reload();return;}
    if(error.code==='spyExpired' || error.code==='seatLost'){stop(error.code);return;}
    const status=board?.status||$('notice');
    status.textContent=t(error.code||(token?'spyOffline':'roomError'));
    delay=4000;
  }finally{
    pending=false;
    if(token && !stopped)poll=setTimeout(watch,delay);
  }
}
function watch(){
  if(token && !document.hidden)request('watch');
}
$('join').onsubmit=async e=>{
  e.preventDefault();
  const button=e.target.querySelector('button');
  button.disabled=true;
  await request('join',$('nickname').value);
  button.disabled=false;
};
$('leave').onclick=()=>request('leave');
document.addEventListener('visibilitychange',watch);
if(!/^[a-f0-9]{64}$/.test(id))stop('spyExpired');
else if(token){$('notice').textContent=t('spyLoading');watch();}
else $('join').hidden=false;
