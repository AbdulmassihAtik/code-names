export const initialTimer={ms:30000,at:0};
export function validTimer(timer){
  return Number.isSafeInteger(timer?.ms) && timer.ms>=0 &&
    Number.isSafeInteger(timer.at) && timer.at>=0;
}

// Each device anchors the remaining duration to its own clock.
export function remaining(timer=initialTimer,now=Date.now()){
  return Math.max(0,timer.ms-(timer.at?Math.max(0,now-timer.at):0));
}

export function changeTimer(timer=initialTimer,command,now=Date.now()){
  let ms=remaining(timer,now);
  let running=!!timer.at && ms>0;
  switch(command){
    case 'toggle':
      running=!running;
      if(!ms)ms=initialTimer.ms;
      break;
    case 'add': ms+=15000;break;
    case 'subtract': ms=Math.max(0,ms-15000);break;
    case 'reset': return initialTimer;
    default: return timer;
  }
  return {ms,at:running && ms?now:0};
}

export function toWire(timer){
  const ms=remaining(timer);
  return {ms,running:!!timer.at && ms>0};
}

export function fromWire(timer){
  return {ms:timer.ms,at:timer.running?Date.now():0};
}

export function mountTimer(container,translate,command){
  const face=document.createElement('span');
  face.className='timer-face';
  face.setAttribute('role','timer');
  face.dir='ltr';
  const digits=document.createElement('b');
  const symbol=document.createElement('span');
  symbol.setAttribute('aria-hidden','true');
  face.append(symbol,digits);
  container.append(face);
  const buttons={};
  if(command){
    for(const [name,text] of [['subtract','−15'],['add','+15'],['toggle',''],['reset','↺']]){
      const button=document.createElement('button');
      button.type='button';
      button.dir='ltr';
      button.textContent=text;
      button.dataset.timer=name;
      button.onclick=()=>command(name);
      buttons[name]=button;
      if(name==='subtract')container.prepend(button);
      else container.append(button);
    }
  }
  let timer=initialTimer, tick;
  function draw(){
    clearTimeout(tick);
    const ms=remaining(timer), seconds=Math.ceil(ms/1000);
    const running=ms>0 && !!timer.at;
    const pad=n=>String(n).padStart(2,'0');
    digits.textContent=pad(Math.floor(seconds/60))+':'+pad(seconds%60);
    symbol.textContent=!ms?'■':running?'▶':'Ⅱ';
    face.classList.toggle('urgent',seconds<=5);
    face.setAttribute('aria-label',translate(!ms?'timerDone':running?'timerRunning':'timerPaused')+' '+digits.textContent);
    if(command){
      buttons.toggle.textContent=translate(running?'timerPause':'timerStart');
      buttons.subtract.disabled=!ms;
    }
    if(running)tick=setTimeout(draw,(ms-1)%1000+1);
  }
  document.addEventListener('visibilitychange',draw);
  return (value=initialTimer)=>{
    timer=value;
    if(command){
      buttons.subtract.title=translate('timerSubtract');
      buttons.add.title=translate('timerAdd');
      buttons.reset.title=translate('timerReset');
      for(const button of [buttons.subtract,buttons.add,buttons.reset])button.setAttribute('aria-label',button.title);
    }
    draw();
  };
}
