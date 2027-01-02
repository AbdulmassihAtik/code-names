import {germanWord} from './card-text.mjs';
import {mountTimer,fromWire} from './timer.mjs';
import {readLanguage} from '../../shared/i18n.mjs';
import {translator} from './strings.mjs';
const player=new URL(location.href).searchParams.get('view')==='player';
const {boardAt}=player ? {} : await import('./game.mjs');

const language=readLanguage(), t=translator(language);
const id=location.hash.slice(1);
const key='asmaa.plus.codenames.spy.marks.'+id;
document.documentElement.dir=language==='ar'?'rtl':'ltr';
document.documentElement.lang=language;
const title=player?t('playerBoard'):t('key');
document.title=title+' · '+t('brand');
document.body.className='spy';
document.body.innerHTML=`<main>
  <div class="board-head"><h1></h1><div class="timer-bar"></div><span id="total"></span></div>
  <p id="status" role="status"></p>
  <div class="board-scroll" dir="rtl"><div class="board"></div></div>
</main>`;
const status=document.getElementById('status');
const grid=document.querySelector('.board');
const total=document.getElementById('total');
const showTimer=mountTimer(document.querySelector('.timer-bar'),t);
document.querySelector('h1').textContent=title;
status.textContent=t('spyLoading');
let revision=-1, reset=0, marks=new Set();
if(!player)try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved){marks=new Set(saved.marks);reset=saved.reset;}
}catch{}

function save(){
  try{localStorage.setItem(key,JSON.stringify({reset,marks:[...marks]}));}catch{}
}

function draw(snapshot){
  const board=player?snapshot:boardAt(snapshot,snapshot.index);
  grid.style.setProperty('--columns',board.size);
  if(!player)document.querySelector('h1').textContent=board.custom?t('custom'):t('keyTitle',{n:snapshot.index+1});
  for(const [i,card] of board.cards.entries()){
    const button=document.createElement(player?'div':'button');
    button.innerHTML='<span class="card-num"></span><span lang="ar" dir="rtl"></span><span lang="de" dir="ltr"></span><span class="card-role"></span>';
    button.children[0].textContent=i+1;
    button.children[1].textContent=card.ar;
    button.children[2].textContent=germanWord(card.de);
    grid.append(button);
    if(player)continue;
    button.dataset.role=card.role;
    button.onclick=()=>{
      if(marks.has(i)) marks.delete(i); else marks.add(i);
      button.setAttribute('aria-pressed',String(marks.has(i)));
      save();
    };
  }
}

function update(snapshot){
  if(snapshot.rev<=revision)return;
  showTimer(snapshot.timer?fromWire(snapshot.timer):undefined);
  if(revision===-1)draw(snapshot);
  if(!player && snapshot.reset!==reset){reset=snapshot.reset;marks.clear();save();}
  const revealed=new Set(snapshot.revealed);
  for(const [i,button] of [...grid.children].entries()){
    const role=player?snapshot.cards[i].role:button.dataset.role;
    button.className=role?'card shown '+role:'card open';
    const label=button.children[3];
    label.textContent=role ? snapshot.teamNames?.[role] || t(role) : '';
    label.dir='auto';
    label.title=label.textContent;
    if(player){
      if(role)revealed.add(i);
      continue;
    }
    button.disabled=revealed.has(i);
    button.setAttribute('aria-pressed',String(button.disabled || marks.has(i)));
    button.title=button.disabled?t('spyMarked'):'';
  }
  total.textContent=t('revealed',{n:revealed.size,max:grid.children.length});
  revision=snapshot.rev;
}

let timer, busy=false;
async function refresh(){
  if(busy || document.hidden)return;
  clearTimeout(timer);
  busy=true;
  let delay=1000;
  try{
    const endpoint=player?'/api/codenames/player':'/api/codenames/spy';
    const response=await fetch(endpoint+'?id='+id,{signal:AbortSignal.timeout(8000)});
    if(response.status===401){location.reload();return;}
    if(response.status===404){
      status.textContent=t('spyExpired');grid.replaceChildren();total.textContent='';
      document.querySelector('.timer-bar').hidden=true;
      document.removeEventListener('visibilitychange',refresh);
      return;
    }
    if(!response.ok)throw new Error();
    update(await response.json());
    const hint=player?t('playerHint'):t('spyHint');
    if(status.textContent!==hint)status.textContent=hint;
  }catch{if(status.textContent!==t('spyOffline'))status.textContent=t('spyOffline');delay=6000;}
  finally{busy=false;}
  timer=setTimeout(refresh,delay);
}

if(/^[a-f0-9]{64}$/.test(id)){
  document.addEventListener('visibilitychange',refresh);
  refresh();
}else status.textContent=t('spyExpired');
