import {teams, teamTarget, extras, recommended, maximum, valid, edition, sizes, difficulties} from './generator.mjs';

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(36).padStart(7,'0');

export function setupBoard({t, openModal, config, hasProgress, closesRoom, start}) {
  const initial = config ?? {size:6, count:4, difficulty:'normal', seed:randomSeed()};
  const select = (name, label, values, format=String) =>
    `<label>${t(label)}<select id="${name}">${values.map(v=>
      `<option value="${v}" ${initial[name]===v?'selected':''}>${format(v)}</option>`).join('')}</select></label>`;
  const body = `<div class="setup">
    <label for="seed">${t('seed')}</label>
    <div><input id="seed" dir="auto" maxlength="48" autocomplete="off" spellcheck="false">
      <button class="alt" id="roll">${t('roll')}</button></div>
    <small>${t(config && config.edition!==edition?'oldBank':'repeat')}</small>
    <div>${select('count','teamCount',[2,3,4])}${select('size','gridSize',sizes,n=>n+' × '+n)}</div>
    ${select('difficulty','difficulty',difficulties,v=>t(v))}
    <small id="level-hint"></small>
    <label class="mode"><input id="sequential" type="checkbox" role="switch">${t('sequential')}</label>
    <small id="mode-hint">${t('sequentialHint')}</small>
    <details><summary>${t('extra')}</summary>
      <div><label for="quota"><span id="quota-label"></span> <output id="quantity"></output></label>
        <button class="subtle" id="auto">${t('automatic')}</button></div>
      <input id="quota" type="range" min="2">
    </details>
    <strong id="summary" aria-live="polite"></strong>
  </div>`;
  let settings;
  openModal({title:t(config?'settings':'create'), body, ok:t('create'), accept:stamp=>{
    if(!hasProgress && !closesRoom) return start(settings,stamp);
    openModal({title:t('replace'), body:'<p>'+t(closesRoom?'roomReplace':'warning')+'</p>', ok:t('confirmReplace'),
      accept:()=>start(settings,stamp)});
  }});

  const get = id=>document.getElementById(id);
  const seed=get('seed'), quota=get('quota');
  seed.value=initial.seed;
  const mode=get('sequential');
  mode.checked=!!initial.sequential;
  function update(reset=false) {
    const size=+get('size').value, count=+get('count').value, difficulty=get('difficulty').value;
    const sequential=mode.checked;
    get('mode-hint').hidden=!sequential;
    get('quota-label').textContent=t(sequential?'baseQuota':'quota');
    quota.max=maximum(size,count,sequential);
    if(reset) quota.value=recommended(size,count,sequential);
    const target=+quota.value;
    settings={seed:seed.value.trim(), count, size, difficulty, target, sequential};
    get('quantity').value=target;
    get('level-hint').textContent=t(difficulty+'Hint');
    const neutral=size**2-target*count-extras(count,sequential)-1;
    const counts=teams.slice(0,count).map(role=>teamTarget(settings,role)).join(' / ');
    get('summary').textContent=sequential?t('sequentialSummary',{counts,neutral}):t('summary',{target,neutral});
    get('accept').disabled=!valid(settings);
  }
  get('roll').onclick=()=>{seed.value=randomSeed();update();};
  get('auto').onclick=get('size').onchange=get('count').onchange=()=>update(true);
  mode.onchange=get('difficulty').onchange=quota.oninput=seed.oninput=()=>update();
  update(true);
  if(config){
    quota.closest('details').open=config.target!==recommended(config.size,config.count,config.sequential);
    quota.value=config.target;
    update();
  }
}
