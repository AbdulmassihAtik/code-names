import {initDesign} from '../../shared/design.mjs';
import {initPage, localized} from '../../shared/i18n.mjs';
import game from './manifest.mjs';
import {labels} from './strings.mjs';

const lines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];
const cells = Array.from(document.querySelectorAll('#board .cell'));
const playerCount = document.getElementById('player-count');
const status = document.getElementById('status');
const teams = {
  X: {card: document.getElementById('team-x'), roster: document.getElementById('players-x')},
  O: {card: document.getElementById('team-o'), roster: document.getElementById('players-o')}
};
const board = Array(cells.length).fill('');
let t;
let number;

function winningLine() {
  return lines.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]);
}

function render() {
  const players = {
    X: Number(playerCount.value) >= 3 ? [1, 3] : [1],
    O: Number(playerCount.value) === 4 ? [2, 4] : [2]
  };
  const moves = board.filter(Boolean).length;
  const side = moves % 2 === 0 ? 'X' : 'O';
  const sideTurns = Math.floor(moves / 2);
  const player = players[side][sideTurns % players[side].length];
  const win = winningLine();
  const finished = Boolean(win) || moves === board.length;

  for (const [mark, {card, roster}] of Object.entries(teams)) {
    const [first, second] = players[mark].map(number);
    roster.textContent = second
      ? t('twoPlayers', {first, second})
      : t('player', {number: first});
    card.toggleAttribute('data-current', !finished && mark === side);
    card.querySelector('.team-mark').setAttribute('aria-label', t('team', {mark}));
  }

  cells.forEach((cell, index) => {
    const mark = board[index];
    cell.textContent = mark;
    cell.dataset.side = mark;
    cell.toggleAttribute('data-win', Boolean(win?.includes(index)));
    cell.setAttribute('aria-disabled', String(finished || Boolean(mark)));
    cell.setAttribute('aria-label', t('cell', {
      row: number(Math.floor(index / 3) + 1),
      column: number(index % 3 + 1),
      value: mark || t('empty')
    }));
  });

  let message;
  if (win) {
    message = t('win', {mark: board[win[0]]});
  } else if (finished) {
    message = t('draw');
  } else {
    message = t('turn', {player: t('player', {number: number(player)}), mark: side});
  }
  if (status.textContent !== message) status.textContent = message;
}

function restart() {
  board.fill('');
  render();
}

cells.forEach((cell, index) => {
  cell.addEventListener('click', () => {
    if (board[index] || winningLine()) return;
    board[index] = board.filter(Boolean).length % 2 === 0 ? 'X' : 'O';
    render();
  });
});
playerCount.addEventListener('change', restart);
document.getElementById('restart').addEventListener('click', restart);

const design = initDesign();
initPage({
  labels,
  onLanguageChange(language, translate) {
    design(translate);
    t = translate;
    number = new Intl.NumberFormat(language, {numberingSystem: language === 'ar' ? 'arab' : 'latn'}).format;
    const name = localized(game.name, language);
    const description = localized(game.description, language);
    document.title = name;
    document.querySelector('meta[name="description"]').content = description;
    document.getElementById('game-name').textContent = name;
    document.getElementById('game-description').textContent = description;
    for (const option of playerCount.options) option.textContent = number(option.value);
    render();
  }
});
