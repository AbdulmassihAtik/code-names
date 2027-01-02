import {germanWord} from './card-text.mjs';
import {mountTimer} from './timer.mjs';
import {activeRoom,syncSpies,manageRoom,configureRoom} from './share.mjs';
import {hostLobby} from './lobby.mjs';
import {initDesign} from '../../shared/design.mjs';
import {languageKey,readLanguage,localizeDocument} from '../../shared/i18n.mjs';
import {teamTarget} from './generator.mjs';
import {boards} from './boards.mjs';
import {setupBoard} from './setup.mjs';
import {boardAt,activeTeams,maxTeamName,icons,fresh,view,reduce,restore} from './game.mjs';
import {translator} from './strings.mjs';
import {icon} from './icons.mjs';

const $=id=>document.getElementById(id);
const design=initDesign();
const viewer=new URL(location.href).searchParams.get('view')==='display';
const storageKey='asmaa.plus.game.v2';
const bilingualKey='asmaa.plus.codenames.bilingual';
let bilingual=true;
try{bilingual=localStorage.getItem(bilingualKey)!=='false';}catch{}
const langKey=languageKey;
let language=readLanguage();
let t=translator(language);
let currentBoard;
function word(id){
  const card=currentBoard.cards[id];
  return bilingual?card.ar+' / '+card.de:card[language];
}
const spyError=error=>t(error?.status===401?'spyLogin':'spyFailed');
function teamName(role){return state.teamNames?.[role] || t(role);}
function names(list){return new Intl.ListFormat(language==='ar'?'ar':'de',{type:'conjunction'}).format(list.map(teamName));}
const smallScreen=window.matchMedia('(max-width: 700px)');
let compact=true;

let durable=true;
let state, pending, toastTimer;
try{state=restore(localStorage.getItem(storageKey));}catch{state=fresh();durable=false;}
if(viewer) document.body.classList.add('viewer');
const timerBar=document.createElement('div');
timerBar.className='timer-bar';
if(viewer)$('total').before(timerBar);
else $('board').parentElement.before(timerBar);
const showTimer=mountTimer(timerBar,key=>t(key),viewer?null:command=>change({type:'timer',command}));
const dialog=$('dialog');
dialog.setAttribute('aria-labelledby','modal-title');
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
function message(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('toast').hidden=true;},3600);}
function snapshot(){return {rev:state.rev,index:state.active};}
function loadCurrent(){if(durable){try{const raw=localStorage.getItem(storageKey);return raw?restore(raw):state;}catch{durable=false;}}return state;}
const channel=(()=>{try{return typeof BroadcastChannel==='function'?new BroadcastChannel(storageKey):null;}catch{return null;}})();
function refresh(s){
  if(s.rev<=state.rev)return;
  state=s;
  if(dialog.open && pending && (pending.rev!==s.rev || pending.index!==s.active)){dialog.close();message(t('stale'));}
  render();
}
function setBilingual(value){
  if(value===bilingual)return;
  bilingual=value;
  render();
}
$('bilingual').onchange=()=>{
  setBilingual($('bilingual').checked);
  try{localStorage.setItem(bilingualKey,String(bilingual));}catch{}
  channel?.postMessage({bilingual});
};
window.addEventListener('storage',e=>{
  if(e.key===storageKey && e.newValue)refresh(restore(e.newValue));
  if(e.key===langKey||e.key===null)setLanguage(e.newValue);
  if(e.key===bilingualKey||e.key===null)setBilingual(e.newValue!=='false');
});
if(channel)channel.onmessage=e=>{
  if(e.data?.ask && !viewer){channel.postMessage({state,bilingual});return;}
  if(typeof e.data?.bilingual==='boolean')setBilingual(e.data.bilingual);
  if(e.data?.state)refresh(restore(JSON.stringify(e.data.state)));
};
if(viewer)channel?.postMessage({ask:true});
async function change(action, expected=snapshot()){
  if(viewer)return false;
  const run=async()=>{
    const current=loadCurrent();
    if(current.rev!==expected.rev || current.active!==expected.index){refresh(current);message(t('stale'));return false;}
    const room=activeRoom(current);
    if(room && !room.started && ['reveal','end','timer','trap'].includes(action.type)){
      showRoom();return false;
    }
    const next=reduce(current,action);
    if(next===current)return false;
    if(action.lobby){
      try{await configureRoom(current,next,action.lobby);}
      catch(error){message(error.code?t(error.code):spyError(error));return false;}
    }
    if(durable){try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{durable=false;message(t('noSave'));}}
    state=next;channel?.postMessage({state:next});render();
    if(!action.lobby && ['generate','reveal','undo','reset','rename','switch','timer'].includes(action.type))
      syncSpies(next,action.type==='generate' && next.config===current.config?'switch':action.type,error=>message(spyError(error)));
    return true;
  };
  if(navigator.locks?.request)return navigator.locks.request(storageKey,run);
  return run();
}
function openModal({title,body,mark='grid',ok,cancel,accept,track=true}){
  if(dialog.open)dialog.close();
  pending=track?snapshot():null;
  $('modal-title').textContent=title;$('modal-icon').innerHTML=icon(mark);
  $('modal-content').innerHTML=body;$('actions').replaceChildren();
  const stamp=pending;
  if(ok){
    const button=document.createElement('button');button.type='button';button.className='primary';button.textContent=ok;button.id='accept';
    button.onclick=async()=>{if(button.disabled)return;button.disabled=true;const values=[...dialog.querySelectorAll('input:checked')].map(el=>el.value);dialog.close();await accept?.(stamp,values);};
    $('actions').append(button);
  }
  const back=document.createElement('button');back.type='button';back.className=ok?'alt':'primary';back.textContent=cancel||(ok?t('cancel'):t('ok'));back.onclick=()=>dialog.close();$('actions').append(back);
  dialog.showModal();
  back.focus();
}
$('close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
function reveal(id){
  const {role}=currentBoard.cards[id];
  openModal({title:t('question'),mark:'eye',body:'<p>'+t('explainReveal')+'</p><div class="sample"><strong>'+word(id)+'</strong><span>'+t('number',{n:id+1})+'</span></div>',ok:t('confirm'),accept:async stamp=>{
    if(await change({type:'reveal',id},stamp)){
      message(t('notice',{word:word(id),team:teamName(role)}));
      if(currentBoard.sequential){
        const result=view(currentBoard,state.logs[state.active]);
        if(result.done)message(t('winners',{names:names(result.winners)}));
        else if(role==='X')message(t('sequentialTrap'));
      }else if(role==='X')trapForm();
    }
  }});
}
function editNames(focusRole,after){
  if(viewer)return;
  const roles=activeTeams(currentBoard);
  const fields=roles.map(role=>'<label class="'+role+'"><span class="crest">'+icon(icons[role])+'</span><input dir="auto" id="name-'+role+'" maxlength="'+maxTeamName+'" autocomplete="off"></label>').join('');
  openModal({title:t('editNames'),mark:'teams',body:'<p>'+t('namesHint')+'</p><div class="name-fields">'+fields+'</div>',ok:t('saveNames'),
    accept:async stamp=>{
      await change({type:'rename',names:Object.fromEntries(roles.map(role=>[role,$('name-'+role).value]))},stamp);
      after?.();
    }});
  for(const role of roles){
    const field=$('name-'+role);
    field.placeholder=t(role);
    field.setAttribute('aria-label',t(role));
    field.value=state.teamNames?.[role] || '';
    field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('accept').click();};
  }
  $('name-'+focusRole).focus();
  $('name-'+focusRole).select();
}
function trapForm(){
  const v=view(currentBoard,state.logs[state.active]);
  if(!v.trapThisTurn||v.done||viewer)return;
  openModal({title:t('trapWho'),mark:'trap',body:'<p>'+t('trapInfo')+'</p><div class="checks">'+activeTeams(currentBoard).map(k=>'<label class="'+k+'"><input type="checkbox" value="'+k+'" '+(v.hitTeams.includes(k)?'checked':'')+'><bdi></bdi></label>').join('')+'</div>',ok:t('save'),cancel:t('later'),accept:(stamp,values)=>change({type:'trap',teams:values},stamp)});
  dialog.querySelectorAll('.checks input').forEach(input=>input.nextElementSibling.textContent=teamName(input.value));
  const sync=()=>{$('accept').disabled=!dialog.querySelector('input:checked');};
  dialog.querySelectorAll('input').forEach(el=>el.onchange=sync);sync();
}
function finishTurn(){
  const b=currentBoard,v=view(b,state.logs[state.active]);
  if(v.trapThisTurn&&!v.hitTeams.length){trapForm();return;}
  const ending=v.turn===b.limit || Math.max(...Object.values(v.scores))===b.target;
  openModal({title:t('endQuestion',{n:v.turn}),mark:'flag',body:'<p>'+t(v.count?'allLists':'pass')+'</p><p>'+(ending?t('finalCount'):t('next',{n:v.turn+1}))+'</p>',ok:t(ending?'approve':'end'),accept:stamp=>change({type:'end'},stamp)});
}
function layout(){
  const list=smallScreen.matches && compact;
  document.body.classList.toggle('compact-cards',list);
  $('layout-controls').hidden=!smallScreen.matches;
  $('layout-toggle').textContent=t(list?'pattern':'list');
  $('layout-toggle').setAttribute('aria-label',t('layout')+' · '+t(list?'pattern':'list'));
}
function setLanguage(value){
  const next=value==='de'?'de':'ar';
  if(next===language)return;
  if(dialog.open)dialog.close();
  clearTimeout(toastTimer);$('toast').hidden=true;
  language=next;t=translator(language);
  localize();render();
}
function localize(){
  localizeDocument(language,t);
  design(t);
  document.title=t('pageTitle');document.querySelector('meta[name="description"]').content=t('description');
}
function render(){
  showTimer(state.timers?.[state.active]);
  updateRoomButton();
  $('bilingual').checked=bilingual;
  document.body.classList.toggle('bilingual',bilingual);
  const languages=bilingual?['ar','de']:[language];
  currentBoard=boardAt(state);
  const index=state.active,b=currentBoard,events=state.logs[index],v=view(b,events);
  document.body.classList.toggle('generated',!!b.custom);
  document.body.dataset.size=b.size;
  document.documentElement.style.setProperty('--team-count',activeTeams(b).length);
  document.documentElement.style.setProperty('--columns',b.size);

  $('title').textContent=b.custom?t('custom'):t('board',{n:index+1});
  $('generate').textContent=t(state.config?'settings':'create');
  $('total').textContent=t('revealed',{n:v.cards.size,max:b.cards.length});
  const choices=state.config?[...boards,state.config]:boards;
  $('tabs').replaceChildren(...choices.map((item,i)=>{
    const tab=document.createElement('button');
    const custom=i===boards.length;
    tab.className='tab';tab.dataset.board=i;
    tab.textContent=custom?'★':String(i+1);
    const size=document.createElement('small');
    size.textContent=item.size+'×'+item.size;
    tab.append(size);
    tab.setAttribute('aria-label',(custom?t('custom'):t('board',{n:i+1}))+' · '+size.textContent);
    tab.setAttribute('aria-pressed',String(i===index));
    return tab;
  }));
  const fragment=document.createDocumentFragment();
  for(const [id,entry] of b.cards.entries()){
    const role=entry.role,shown=v.cards.has(id),card=document.createElement('button');
    card.type='button';card.className='card '+(shown?'shown '+role:'open');card.disabled=viewer||shown||v.done;
    card.dir=document.documentElement.dir;
    card.dataset.card=id;card.setAttribute('aria-label',t('word',{n:id+1})+' · '+languages.map(lang=>entry[lang]).join(' · ')+(shown?' · '+teamName(role):''));
    card.innerHTML='<span class="card-num">'+(id+1)+'</span>';
    for(const lang of languages){
      const label=document.createElement('span');
      label.className='card-word';
      label.lang=lang;
      label.dir=lang==='ar'?'rtl':'ltr';
      label.textContent=lang==='de'?germanWord(entry.de):entry.ar;
      card.append(label);
    }
    if(shown){
      const label=document.createElement('bdi');
      label.className='card-role';
      label.textContent=label.title=teamName(role);
      card.append(label);
    }
    fragment.append(card);
  }
  const prev=document.activeElement?.dataset.card;
  $('board').replaceChildren(fragment);
  if(prev!==undefined && !dialog.open)$('board').querySelector('[data-card="'+prev+'"]:not(:disabled)')?.focus({preventScroll:true});
  $('scores').innerHTML=activeTeams(b).map(k=>{
    const target=teamTarget(b,k);
    return '<div class="team '+k+'" style="--target:'+target+'"><div class="team-head"><span class="crest">'+icon(icons[k])+'</span><span class="team-name"></span><span class="score-val" aria-label="'+t('score',{n:v.scores[k],max:target})+'"><b>'+v.scores[k]+'</b><span>/</span>'+target+'</span></div><div class="meter" aria-hidden="true">'+Array.from({length:target},(_,j)=>'<span class="'+(j<v.scores[k]?'filled':'')+'"></span>').join('')+'</div>'+(v.restricted.includes(k)&&!v.done?'<small class="restriction">'+t('limited')+'</small>':'')+'</div>';
  }).join('');
  activeTeams(b).forEach((role,i)=>{
    const slot=$('scores').children[i].querySelector('.team-name');
    const label=document.createElement(viewer?'bdi':'button');
    label.dir='auto';
    label.textContent=teamName(role);
    label.title=teamName(role);
    if(!viewer){
      label.setAttribute('aria-label',t('editNames')+' · '+teamName(role));
      label.insertAdjacentHTML('beforeend',icon('edit'));
      label.onclick=()=>editNames(role);
    }
    slot.append(label);
  });
  $('hint').textContent=t(v.done?'counted':viewer?'adminReveals':'choose');
  $('undo').disabled=!events.length;$('reset').disabled=!events.length;
  $('round-title').textContent=v.done?t('outcome'):b.sequential?t('sequential'):t('roundNumber',{n:v.turn,max:b.limit});
  $('round-note').textContent=v.done?t(v.winners.length>1?'tied':'winners',{names:names(v.winners)}):
    b.sequential?t(b.cards[v.last]?.role==='X'?'sequentialTrap':'sequentialWin'):v.count?t('roundCount',{n:v.count}):t('wait');
  $('penalty').replaceChildren();
  if(v.trapThisTurn&&!v.done){
    if(!viewer){const btn=document.createElement('button');btn.className='trap-set';btn.textContent=v.hitTeams.length?t('trapHits',{names:names(v.hitTeams)}):t('markTrap');btn.onclick=trapForm;$('penalty').append(btn);}
    else if(v.hitTeams.length)$('penalty').textContent=t('trapHits',{names:names(v.hitTeams)});
  }
  $('end').hidden=v.done||!!b.sequential;$('end').innerHTML=icon('check')+t('end');layout();
}
function updateRoomButton(waiting=0){
  if(viewer)return;
  const room=activeRoom(state);
  $('room-label').textContent=t(!room?'room':room.started?'manageRoom':'lobby')+(waiting?' · '+waiting:'');
}
function showRoom(){
  if(viewer)return;
  const requested=state;
  hostLobby({state,board:currentBoard,t,openModal,current:()=>loadCurrent().rev===requested.rev,
    rename:()=>editNames('R',showRoom),setup:id=>configure(showRoom,id),refresh:updateRoomButton,
    canConfigure:currentBoard.custom || !activeRoom({...state,active:boards.length})});
}
$('key').onclick=showRoom;
let checking=false;
if(!viewer)setInterval(async()=>{
  if(checking || document.hidden || dialog.open)return;
  const room=activeRoom(state);
  if(!room)return;
  checking=true;
  try{
    const result=await manageRoom(state.active,room.room,{op:'status'});
    if(activeRoom(state)?.room===room.room)updateRoomButton(result.seats.filter(s=>!s.team).length);
  }catch{/* Opening the room retries and reports connection errors. */}
  finally{checking=false;}
},5000);
$('language').onclick=()=>{
  const next=language==='ar'?'de':'ar';setLanguage(next);
  try{localStorage.setItem(langKey,next);}catch{}
};
$('layout-toggle').onclick=()=>{compact=!compact;layout();};
smallScreen.addEventListener('change',layout);
$('board').onclick=e=>{const card=e.target.closest('[data-card]');if(card&&!card.disabled&&!viewer)reveal(Number(card.dataset.card));};
$('tabs').onclick=e=>{const btn=e.target.closest('[data-board]');if(btn)change({type:'switch',index:Number(btn.dataset.board)});};
$('generate').onclick=()=>configure();
function configure(after,lobby){
  const existing=activeRoom(state);
  if(currentBoard.custom && existing && !existing.started)lobby=existing.room;
  if(!viewer)setupBoard({t,openModal,config:state.config,
    hasProgress:!!state.logs[boards.length]?.length,
    closesRoom:!lobby && !!activeRoom({...state,active:boards.length}),
    start:async(config,stamp)=>{
      await change({type:'generate',config,lobby},stamp);
      after?.();
    }});
}
$('end').onclick=finishTurn;
$('undo').onclick=()=>{
  const e=state.logs[state.active].at(-1);if(!e)return;
  const desc=e.type==='reveal'?t('undoCard',{word:word(e.id)}):t(e.type==='trap'?'undoTrap':'undoTurn');
  openModal({title:t('undoTitle'),mark:'undo',body:'<p>'+desc+'</p>',ok:t('undoConfirm'),accept:stamp=>change({type:'undo'},stamp)});
};
$('reset').onclick=()=>openModal({title:currentBoard.custom?t('reset'):t('resetTitle',{n:state.active+1}),mark:'turn',body:'<p>'+t('resetDesc')+'</p>',ok:t('resetConfirm'),accept:stamp=>change({type:'reset'},stamp)});
$('help').onclick=()=>{
  const b=currentBoard,vars={target:b.target,neutral:b.cards.filter(c=>c.role==='N').length,max:b.limit};
  const rules=b.sequential?['sequentialHint','sequentialPlay','sequentialWin','sequentialTrap']:['rule1','rule2','rule3','rule4','rule5'];
  openModal({title:t('help'),mark:'help',body:'<ul>'+rules.map(k=>'<li>'+t(k,vars)+'</li>').join('')+'</ul>'+(viewer?'':'<p>'+t('projectInfo')+'</p>')});
};
$('project').onclick=()=>{const url=new URL(location.href);url.hash='';url.searchParams.set('view','display');const w=window.open(url.href,'asmaa_plus_projector');if(w)w.focus();else message(t('popups'));};
$('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch{message(t('fullError'));}};
if(!document.documentElement.requestFullscreen)$('full').remove();
localize();render();
if(!durable)message(t('noSave'));
