import {recommended, maximum, valid, edition, sizes, difficulties} from './generator.mjs';

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(36).padStart(7,'0');

export function setupBoard({t, openModal, config, hasProgress, start}) {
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
    <details><summary>${t('extra')}</summary>
      <div><label for="quota">${t('quota')} <output id="quantity"></output></label>
        <button class="subtle" id="auto">${t('automatic')}</button></div>
      <input id="quota" type="range" min="2">
    </details>
    <strong id="summary" aria-live="polite"></strong>
  </div>`;
  let settings;
  openModal({title:t(config?'settings':'create'), body, ok:t('create'), accept:stamp=>{
    if(!hasProgress) return start(settings,stamp);
    openModal({title:t('replace'), body:'<p>'+t('warning')+'</p>', ok:t('confirmReplace'),
      accept:()=>start(settings,stamp)});
  }});

  const get = id=>document.getElementById(id);
  const seed=get('seed'), quota=get('quota');
  seed.value=initial.seed;
  function update(reset=false) {
    const size=+get('size').value, count=+get('count').value, difficulty=get('difficulty').value;
    quota.max=maximum(size,count);
    if(reset) quota.value=recommended(size,count);
    const target=+quota.value;
    settings={seed:seed.value.trim(), count, size, difficulty, target};
    get('quantity').value=target;
    get('level-hint').textContent=t(difficulty+'Hint');
    get('summary').textContent=t('summary',{target,neutral:size**2-target*count-1});
    get('accept').disabled=!valid(settings);
  }
  get('roll').onclick=()=>{seed.value=randomSeed();update();};
  get('auto').onclick=get('size').onchange=get('count').onchange=()=>update(true);
  get('difficulty').onchange=quota.oninput=seed.oninput=()=>update();
  update(true);
  if(config){
    quota.closest('details').open=config.target!==recommended(config.size,config.count);
    quota.value=config.target;
    update();
  }
}
