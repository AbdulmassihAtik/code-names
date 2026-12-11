import {translator} from './strings.mjs';
import {icon} from './icons.mjs';
import {games} from './catalog.mjs';

const langKey = 'asmaa.plus.language';
let language = 'ar';
try { if (localStorage.getItem(langKey) === 'de') language = 'de'; } catch {}

const list = document.getElementById('games');
const cardTemplate = document.getElementById('game-card-template');
for (const game of games) {
  const item = cardTemplate.content.firstElementChild.cloneNode(true);
  const heading = item.querySelector('h3');
  heading.id = game.id + '-title';
  heading.dataset.t = game.name;
  item.querySelector('article').setAttribute('aria-labelledby', heading.id);
  item.querySelector('.game-category').dataset.t = game.category;
  item.querySelector('.game-description').dataset.t = game.description;
  const link = item.querySelector('.play-game');
  link.href = './games/' + game.id + '/';
  link.dataset.t = game.playLabel;
  const details = item.querySelector('.game-details');
  for (const detail of game.details ?? []) {
    const tag = document.createElement('li');
    if (detail.icon) {
      const mark = document.createElement('span');
      mark.dataset.i = detail.icon;
      tag.append(mark);
    }
    const label = document.createElement('span');
    label.dataset.t = detail.label;
    tag.append(label);
    details.append(tag);
  }
  const artwork = game.artwork && document.getElementById('art-' + game.artwork);
  if (artwork) item.querySelector('.game-art').replaceChildren(artwork.content.cloneNode(true));
  list.append(item);
}

document.querySelectorAll('[data-i]').forEach(el => { el.innerHTML = icon(el.dataset.i); });

function localize() {
  const t = translator(language);
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = t('libraryTitle');
  document.querySelector('meta[name="description"]').content = t('libraryDescription');
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.label)); });
  document.querySelectorAll('[data-title]').forEach(el => { el.title = t(el.dataset.title); });
  const toggle = document.getElementById('language');
  toggle.textContent = t('nextLanguage');
  toggle.title = t('language');
  toggle.setAttribute('lang', language === 'ar' ? 'de' : 'ar');
  toggle.dir = language === 'ar' ? 'ltr' : 'rtl';
}

document.getElementById('language').addEventListener('click', () => {
  language = language === 'ar' ? 'de' : 'ar';
  localize();
  try { localStorage.setItem(langKey, language); } catch {}
});

window.addEventListener('storage', event => {
  if (event.key === langKey || event.key === null) {
    language = event.newValue === 'de' ? 'de' : 'ar';
    localize();
  }
});

localize();
