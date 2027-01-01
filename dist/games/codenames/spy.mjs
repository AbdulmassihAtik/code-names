import {germanWord} from './card-text.mjs';
import {readLanguage} from '../../shared/i18n.mjs';
import {translator} from './strings.mjs';
import {boardAt} from './game.mjs';

const language=readLanguage(), t=translator(language);
const id=location.hash.slice(1);
const key='asmaa.plus.codenames.spy.marks.'+id;
document.documentElement.dir=language==='ar'?'rtl':'ltr';
document.documentElement.lang=language;
document.title=t('key')+' · '+t('brand');
document.body.className='spy';
document.body.innerHTML=`<main>
  <div class="board-head"><h1></h1><span id="total"></span></div>
  <p id="status" role="status"></p>
  <div class="board-scroll" dir="rtl"><div class="board"></div></div>
</main>`;
const status=document.getElementById('status');
const grid=document.querySelector('.board');
const total=document.getElementById('total');
document.querySelector('h1').textContent=t('key');
status.textContent=t('spyLoading');
let revision=-1, reset=0, marks=new Set();
try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved){marks=new Set(saved.marks);reset=saved.reset;}
}catch{}

function save(){
  try{localStorage.setItem(key,JSON.stringify({reset,marks:[...marks]}));}catch{}
}

function draw(snapshot){
  const board=boardAt(snapshot,snapshot.index);
  grid.style.setProperty('--columns',board.size);
  document.querySelector('h1').textContent=board.custom?t('custom'):t('keyTitle',{n:snapshot.index+1});
  for(const [i,card] of board.cards.entries()){
    const button=document.createElement('button');
    button.className='card shown '+card.role;
    button.innerHTML='<span class="card-num"></span><span lang="ar" dir="rtl"></span><span lang="de" dir="ltr"></span><span class="card-role"></span>';
    button.children[0].textContent=i+1;
    button.children[1].textContent=card.ar;
    button.children[2].textContent=germanWord(card.de);
    button.dataset.role=card.role;
    button.onclick=()=>{
      if(marks.has(i)) marks.delete(i); else marks.add(i);
      button.setAttribute('aria-pressed',String(marks.has(i)));
      save();
    };
    grid.append(button);
  }
}

function update(snapshot){
  if(snapshot.rev<=revision)return;
  if(revision===-1)draw(snapshot);
  if(snapshot.reset!==reset){reset=snapshot.reset;marks.clear();save();}
  const revealed=new Set(snapshot.revealed);
  for(const [i,button] of [...grid.children].entries()){
    const role=button.dataset.role;
    const label=button.children[3];
    label.textContent=snapshot.teamNames?.[role] || t(role);
    label.dir='auto';
    label.title=label.textContent;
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
  let delay=3000;
  try{
    const response=await fetch('/api/codenames/spy?id='+id,{signal:AbortSignal.timeout(8000)});
    if(response.status===401){location.reload();return;}
    if(response.status===404){
      status.textContent=t('spyExpired');grid.replaceChildren();total.textContent='';
      document.removeEventListener('visibilitychange',refresh);
      return;
    }
    if(!response.ok)throw new Error();
    update(await response.json());
    if(status.textContent!==t('spyHint'))status.textContent=t('spyHint');
  }catch{if(status.textContent!==t('spyOffline'))status.textContent=t('spyOffline');delay=6000;}
  finally{busy=false;}
  timer=setTimeout(refresh,delay);
}

if(/^[a-f0-9]{64}$/.test(id)){
  document.addEventListener('visibilitychange',refresh);
  refresh();
}else status.textContent=t('spyExpired');
