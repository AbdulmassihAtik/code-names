import {initDesign} from '../../shared/design.mjs';
import game from './manifest.mjs';
import {initPage, localized} from '../../shared/i18n.mjs';
import {labels} from './strings.mjs';

const faces = [
  ['🍎', 'apple'], ['☀️', 'sun'], ['🦊', 'fox'], ['⛵', 'sailboat'],
  ['🦋', 'butterfly'], ['🌵', 'cactus'], ['☂️', 'umbrella'], ['🐢', 'turtle'],
  ['🚲', 'bicycle'], ['🐙', 'octopus'], ['🌙', 'moon'], ['🎈', 'balloon']
];

const setup = document.getElementById('setup');
const players = document.getElementById('players');
const age = document.getElementById('age');
const start = document.getElementById('start');
const roundSection = document.getElementById('round');
const scores = document.getElementById('scores');
const status = document.getElementById('status');
const board = document.getElementById('board');

let round;
let hideTimer;
let t;
let numbers;
let names;

function shuffledDeck(pairCount) {
  const pairs = faces.slice(0, pairCount);
  const deck = [...pairs, ...pairs];
  for (let index = deck.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [deck[index], deck[swap]] = [deck[swap], deck[index]];
  }
  return deck;
}

function playerName(index) {
  return t('player', {number: numbers.format(index + 1)});
}

function renderStatus() {
  const player = playerName(round.turn);
  if (round.remaining === 0) {
    const best = Math.max(...round.points);
    const winners = round.points.flatMap((points, index) => points === best ? [playerName(index)] : []);
    const score = numbers.format(best);
    status.textContent = winners.length === 1
      ? t('winner', {player: winners[0], score})
      : t('tie', {players: names.format(winners), score});
  } else if (round.open.length === 2) {
    const next = (round.turn + 1) % round.points.length;
    status.textContent = t('mismatch', {player: playerName(next)});
  } else if (round.open.length === 1) {
    status.textContent = t('second', {player});
  } else {
    status.textContent = round.justMatched ? t('match', {player}) : t('turn', {player});
  }
}

function renderRound() {
  round.points.forEach((points, index) => {
    const item = scores.children[index];
    item.textContent = playerName(index) + ' · ' + numbers.format(points);
    item.toggleAttribute('data-current', round.remaining > 0 && index === round.turn);
  });

  round.cards.forEach((card, index) => {
    const open = round.open.includes(card);
    const {button, face, matched} = card;
    const revealed = open || matched;
    const number = numbers.format(index + 1);
    const symbol = revealed ? t(face[1]) : '';
    const name = matched ? t('cardMatched', {number, symbol})
      : open ? t('cardOpen', {number, symbol})
      : t('cardHidden', {number});

    button.firstElementChild.textContent = revealed ? face[0] : '?';
    button.toggleAttribute('data-revealed', revealed);
    button.toggleAttribute('data-matched', matched);
    button.tabIndex = matched ? -1 : 0;
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-disabled', String(revealed || round.open.length === 2));
  });

  renderStatus();
}

function flip(card) {
  if (card.matched || round.open.includes(card) || round.open.length === 2) return;

  round.justMatched = false;
  round.open.push(card);
  if (round.open.length === 2) {
    const [first, second] = round.open;
    if (first.face === second.face) {
      first.matched = second.matched = true;
      round.points[round.turn]++;
      round.remaining--;
      round.open = [];
      round.justMatched = true;
    } else {
      hideTimer = setTimeout(() => {
        round.open = [];
        round.turn = (round.turn + 1) % round.points.length;
        renderRound();
      }, 1100);
    }
  }
  renderRound();
}

setup.addEventListener('submit', event => {
  event.preventDefault();
  clearTimeout(hideTimer);

  const pairCount = Number(age.value);
  const cards = shuffledDeck(pairCount).map(face => {
    const button = document.createElement('button');
    const symbol = document.createElement('span');
    button.type = 'button';
    button.className = 'memory-card';
    symbol.setAttribute('aria-hidden', 'true');
    button.append(symbol);
    const card = {face, button, matched: false};
    button.addEventListener('click', () => flip(card));
    return card;
  });
  round = {
    cards,
    points: Array(Number(players.value)).fill(0),
    turn: 0,
    remaining: pairCount,
    open: [],
    justMatched: false
  };
  board.replaceChildren(...cards.map(card => card.button));
  board.toggleAttribute('data-large', pairCount === faces.length);
  scores.replaceChildren(...round.points.map(() => document.createElement('li')));
  start.dataset.t = 'restart';
  start.textContent = t('restart');
  roundSection.hidden = false;
  renderRound();
  cards[0].button.focus();
});

const design = initDesign();
initPage({
  labels,
  onLanguageChange(language, translate) {
    design(translate);
    t = translate;
    numbers = new Intl.NumberFormat(language === 'ar' ? 'ar-u-nu-arab' : 'de');
    names = new Intl.ListFormat(language);
    const name = localized(game.name, language);
    document.getElementById('game-name').textContent = name;
    document.title = name;
    document.querySelector('meta[name="description"]').content = localized(game.description, language);
    if (round) renderRound();
  }
});
