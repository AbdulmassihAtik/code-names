import {activeRoom,openRoom,manageRoom} from './share.mjs';
import {activeTeams} from './game.mjs';

function node(tag,text,cls){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  return el;
}

export function hostLobby({state,board,t,openModal,current,rename,setup,refresh,canConfigure}){
  const dialog=document.getElementById('dialog');
  const roles=activeTeams(board);
  const name=k=>state.teamNames?.[k]||t(k);
  openModal({title:t('room'),mark:'teams',body:'<div class="lobby"></div>',cancel:t('close')});
  const box=dialog.querySelector('.lobby');
  const live=()=>box.isConnected && dialog.open && current();
  const banner=node('p','', 'room-error');
  banner.setAttribute('role','alert');
  const teamList=node('div',null,'room-teams');
  const boardLabel=board.custom?t('custom'):t('board',{n:state.active+1});
  box.append(node('b',boardLabel+' · '+board.size+' × '+board.size),teamList,banner);
  for(const k of roles){
    const tag=node('span',name(k),k);
    tag.dir='auto';
    teamList.append(tag);
  }
  const renameButton=node('button',t('editNames'),'subtle');
  renameButton.onclick=rename;
  teamList.append(renameButton);
  let room,busy=false,polling=false;
  const content=node('div');
  box.append(content);
  function fail(error){
    banner.textContent=t(error.status===401?'spyLogin':error.code||'roomError');
  }
  async function connect(){
    if(busy)return;
    busy=true;
    banner.textContent=t('spyLoading');
    try{
      const result=await openRoom(state,current);
      refresh();
      if(!live())return;
      room=result;
      banner.textContent='';
      show();
    }catch(error){if(live()){intro();fail(error);}}
    finally{busy=false;}
  }
  function intro(){
    if(activeRoom(state)){
      const retry=node('button',t('retryRoom'),'primary');
      retry.onclick=connect;
      content.replaceChildren(retry);
      return;
    }
    const choose=node('button',t('roomSetup'),'alt');
    choose.onclick=()=>setup();
    const create=node('button',t('createRoom'),'primary');
    create.id='create-room';
    create.onclick=connect;
    content.replaceChildren(node('p',t('roomIntro')),choose,create);
  }
  function show(){
    if(!room.started && canConfigure){
      const adjust=node('button',t('roomSetup'),'subtle');
      adjust.onclick=()=>setup(room.id);
      teamList.append(adjust);
    }
    const url=new URL('./',location.href);
    url.searchParams.set('view','room');
    url.hash=room.id;
    const invite=node('div',null,'room-invite');
    const link=node('input');
    link.readOnly=true;link.dir='ltr';link.value=url.href;
    link.setAttribute('aria-label',t('invite'));
    link.onclick=()=>link.select();
    const copy=node('button',t('copyLink'),'primary');
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(link.value);copy.textContent=t('copied');}
      catch{link.select();banner.textContent=t('manualCopy');}
    };
    invite.append(link,copy);
    const title=node('h3');
    title.setAttribute('aria-live','polite');
    const list=node('div',null,'roster');
    const hint=node('p');
    const start=node('button',t('startRoom'),'primary');
    start.id='start-room';
    start.onclick=()=>edit({op:'start'});
    const close=node('button',t('closeRoom'),'quiet');
    close.onclick=()=>{if(confirm(t('closeRoomConfirm')))edit({op:'close'});};
    content.replaceChildren(node('p',t('invite')),invite,title,list,hint,start,close);
    function render(){
      const {started,seats}=room;
      title.textContent=t(started?'roomLive':'roomWaiting',{n:seats.length});
      start.hidden=started;
      start.disabled=!seats.length||seats.some(s=>!s.team);
      const missing=roles.filter(k=>!seats.some(s=>s.team===k && s.spy));
      hint.textContent=t(started?'lateHint':start.disabled?'roomNotReady':'readyHint');
      if(!started && !start.disabled && missing.length)
        hint.textContent+=' '+t('missingSpies',{names:missing.map(name).join(' · ')});
      list.replaceChildren();
      if(!seats.length)list.append(node('div',t('emptyRoom'),'empty-room'));
      for(const seat of seats){
        const row=node('div',null,'seat '+(seat.team||''));
        const label=node('bdi',seat.name);
        const select=node('select');
        select.setAttribute('aria-label',t('teamCount')+' · '+seat.name);
        select.add(new Option(t('unassigned'),''));
        for(const k of roles)select.add(new Option(name(k),k));
        select.value=seat.team||'';
        select.disabled=started && !!seat.team;
        const role=node('button',t(seat.spy?'spyRole':'playerRole'),'role-button');
        role.setAttribute('aria-pressed',String(seat.spy));
        role.setAttribute('aria-label',t('spyRole')+' · '+seat.name);
        role.disabled=started || !seat.team;
        select.onchange=()=>edit({op:'assign',key:seat.key,team:select.value||null,spy:!!select.value && seat.spy});
        role.onclick=()=>edit({op:'assign',key:seat.key,team:seat.team,spy:!seat.spy});
        const remove=node('button','×','remove-seat');
        remove.title=t('removeSeat',{name:seat.name});
        remove.setAttribute('aria-label',remove.title);
        remove.onclick=()=>{if(confirm(remove.title))edit({op:'remove',key:seat.key});};
        row.append(label,select,role,remove);
        list.append(row);
      }
    }
    async function edit(data){
      if(busy || !live())return;
      busy=true;
      list.inert=true;start.disabled=true;
      banner.textContent='';
      try{
        const result=await manageRoom(state.active,room.id,data);
        if(!live())return;
        if(result.closed || data.op==='start'){dialog.close();refresh();return;}
        room=result;
      }catch(error){fail(error);}
      finally{busy=false;list.inert=false;if(live())render();}
    }
    render();
    const interval=setInterval(async()=>{
      if(!live()){clearInterval(interval);return;}
      if(busy || polling || document.hidden)return;
      polling=true;
      const before=room;
      try{
        const result=await manageRoom(state.active,room.id,{op:'status'});
        if(!busy && before===room && live()){
          if(banner.textContent===t('spyOffline'))banner.textContent='';
          if(JSON.stringify(result)!==JSON.stringify(room)){room=result;render();}
        }
      }catch(error){if(live())banner.textContent=t(error.code||'spyOffline');}
      finally{polling=false;}
    },1500);
    dialog.addEventListener('close',()=>clearInterval(interval),{once:true});
  }
  if(activeRoom(state))connect();
  else intro();
}
