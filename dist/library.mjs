import {initPage, localized} from './shared/i18n.mjs';
import {icon} from './shared/icons.mjs';
import {labels} from './library-strings.mjs';
import {games} from './catalog.mjs';
import {initDesign} from './shared/design.mjs';

const design = initDesign();
const symbols = {
  memory: '<rect x="3" y="4" width="12" height="16" rx="2" transform="rotate(-12 9 12)"/><rect x="10" y="4" width="12" height="16" rx="2" fill="var(--paper)" transform="rotate(12 16 12)"/><path d="m16 9 2 3-2 3-2-3z" fill="currentColor"/>',
  quiz: '<path d="M4 3h16q2 0 2 2v12q0 2-2 2h-8l-5 4v-4H4q-2 0-2-2V5q0-2 2-2Z"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .4-1 1M12 16h.01"/>',
  'tic-tac-toe': '<path d="M8 2v20M16 2v20M2 8h20M2 16h20M2 2l3 3m0-3L2 5m9 6 2 2m0-2-2 2"/><circle cx="20" cy="20" r="2"/><circle cx="12" cy="4" r="2"/>'
};
const list = document.getElementById('games');
const template = document.getElementById('game-card-template');
const orderedGames = [...games.filter(game => !game.demo), ...games.filter(game => game.demo)];
const cards = orderedGames.map(game => {
  const item = template.content.firstElementChild.cloneNode(true);
  item.dataset.game = game.id;
  item.classList.toggle('preview', !!game.preview);

  const article = item.querySelector('article');
  const heading = item.querySelector('h2');
  heading.id = game.id + '-title';
  article.setAttribute('aria-labelledby', heading.id);
  if (game.demo) {
    article.classList.add('is-demo');
    article.dataset.demo = 'true';
  } else {
    item.querySelector('.demo-badge')?.remove();
  }
  item.querySelector('.play-game').href = './games/' + game.id + '/';
  const details = (game.details ?? []).map(detail => {
    const tag = document.createElement('li');
    if (detail.icon) {
      const mark = document.createElement('span');
      mark.innerHTML = icon(detail.icon);
      tag.append(mark);
    }
    const label = document.createElement('span');
    tag.append(label);
    item.querySelector('.game-details').append(tag);
    return {text: detail.label, label};
  });
  if (!details.length) item.querySelector('.game-details').remove();
  const artwork = item.querySelector('.game-art');
  if (game.artwork) {
    const image = document.createElement('img');
    image.src = game.artwork;
    image.alt = '';
    image.className = 'game-cover';
    artwork.replaceChildren(image);
  } else {
    artwork.querySelector('[data-i]').innerHTML = icon(game.id, symbols);
  }
  list.append(item);
  return {game, item, heading, details};
});

initPage({
  labels,
  onLanguageChange(language, t) {
    design(t);
    document.title = t('libraryTitle');
    document.querySelector('meta[name="description"]').content = t('libraryDescription');
    for (const {game, item, heading, details} of cards) {
      heading.textContent = localized(game.name, language);
      item.querySelector('.game-category').textContent = game.preview ? t('preview') : localized(game.category, language);
      item.querySelector('.game-description').textContent = localized(game.preview ?? game.description, language);
      const link = item.querySelector('.play-game');
      const action = game.preview ? t('viewPreview') : localized(game.playLabel, language), name = localized(game.name, language);
      link.textContent = action;
      link.setAttribute('aria-label', action.includes(name) ? action : action + ' · ' + name);
      for (const {text, label} of details) label.textContent = localized(text, language);
    }
  }
});
