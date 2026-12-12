import {initPage, localized} from './shared/i18n.mjs';
import {icon} from './shared/icons.mjs';
import {labels} from './library-strings.mjs';
import {games} from './catalog.mjs';

const list = document.getElementById('games');
const template = document.getElementById('game-card-template');
const orderedGames = [
  ...games.filter(game => !game.demo),
  ...games.filter(game => game.demo)
];
const cards = orderedGames.map(game => {
  const item = template.content.firstElementChild.cloneNode(true);
  const article = item.querySelector('article');
  const heading = item.querySelector('h3');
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
    artwork.querySelector('[data-i]').innerHTML = icon('grid');
  }
  list.append(item);
  return {game, item, heading, details};
});

initPage({
  labels,
  onLanguageChange(language, t) {
    document.title = t('libraryTitle');
    document.querySelector('meta[name="description"]').content = t('libraryDescription');
    for (const {game, item, heading, details} of cards) {
      heading.textContent = localized(game.name, language);
      item.querySelector('.game-category').textContent = localized(game.category, language);
      item.querySelector('.game-description').textContent = localized(game.description, language);
      const link = item.querySelector('.play-game');
      const action = localized(game.playLabel, language), name = localized(game.name, language);
      link.textContent = action;
      link.setAttribute('aria-label', action.includes(name) ? action : action + ' · ' + name);
      for (const {text, label} of details) label.textContent = localized(text, language);
    }
  }
});
