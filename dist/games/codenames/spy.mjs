import {sharedBoard} from './shared-board.mjs';
import {readLanguage} from '../../shared/i18n.mjs';
import {translator} from './strings.mjs';
const player=new URL(location.href).searchParams.get('view')==='player';
const {boardAt}=player ? {} : await import('./game.mjs');

const language=readLanguage(), t=translator(language);
const id=location.hash.slice(1);
document.documentElement.dir=language==='ar'?'rtl':'ltr';
document.documentElement.lang=language;
const {update,status,grid,total}=sharedBoard({player,t,id,boardAt});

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
