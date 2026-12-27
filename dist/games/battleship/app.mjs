import {initDesign} from '../../shared/design.mjs';
import {initPage, localized} from '../../shared/i18n.mjs';
import {ageGroups, categories} from '../../shared/trivia-bank.mjs';
import game from './manifest.mjs';
import {labels} from './strings.mjs';
import {canPlace, createMatch, fleetSizes, isAfloat, judgeAnswer, lockFleet, placeShip, takeShot} from './game.mjs';
import {byId, getQuestionBank, initBankEditor, setOptions} from './question-editor.mjs';

const saveKey = 'asmaa.game.battleship.v1';
const colors = ['#286da3', '#a23f58', '#297e5a', '#8a5516'];
const marks = {unknown: '', occupied: '■', miss: '·', revealed: '?', hit: '×'};
const outcomes = {miss: 'moveMiss', incorrect: 'moveIncorrect', hit: 'moveHit', sunk: 'moveSunk'};
const defaults = {
  config: {size: 6, count: 2, names: ['', '', '', ''], age: '7-9', categories: Object.keys(categories)},
  match: null,
  history: [],
  edits: {}
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if (saved?.config && Array.isArray(saved.history) && saved.edits) return saved;
  } catch {}
  return defaults;
}

const state = loadState();
const {config} = state;
const undo = byId('undo');
const target = byId('target');
const placementBoard = byId('placement-board');
const targetBoard = byId('target-board');
const dialog = byId('question-dialog');
const solution = byId('solution');
let placementVisible = false;
let invalidPlacement = false;
let language, t;
let openQuestion = null;

function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(state));
    byId('storage-warning').hidden = true;
  } catch {
    byId('storage-warning').hidden = false;
  }
}

function questionPool() {
  return getQuestionBank(state.edits).filter(question =>
    question.age === config.age && config.categories.includes(question.category)
  );
}

function renderPool() {
  const count = questionPool().length;
  byId('pool-message').textContent = count ? t('pool', {count}) : t('noQuestions');
  byId('begin').disabled = count === 0;
}

const localizeEditor = initBankEditor({edits: state.edits, onChange() {
  save();
  renderPool();
}});

function renderNames() {
  const container = byId('names');
  for (let index = 0; index < config.names.length; index++) {
    let label = container.children[index];
    if (!label) {
      label = document.createElement('label');
      const caption = document.createElement('span');
      const field = document.createElement('input');
      field.maxLength = 32;
      field.dir = 'auto';
      field.value = config.names[index];
      field.addEventListener('input', () => {
        config.names[index] = field.value;
        save();
      });
      label.append(caption, field);
      container.append(label);
    }
    label.hidden = index >= config.count;
    label.firstElementChild.textContent = t('teamName', {number: index + 1});
    label.lastElementChild.placeholder = t('defaultTeam', {number: index + 1});
  }
}

function renderSetup() {
  byId('size').value = config.size;
  byId('team-count').value = config.count;
  setOptions(byId('age'), ageGroups.map(age => [age, age.replace('-', '–')]), config.age);
  renderNames();
  const container = byId('categories');
  for (const [id, name] of Object.entries(categories)) {
    let label = container.querySelector('[data-category="' + id + '"]');
    if (!label) {
      label = document.createElement('label');
      label.dataset.category = id;
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = config.categories.includes(id);
      checkbox.addEventListener('change', () => {
        config.categories = [...container.querySelectorAll('input:checked')].map(input =>
          input.parentElement.dataset.category
        );
        save();
        renderPool();
      });
      label.append(checkbox, document.createElement('span'));
      container.append(label);
    }
    label.lastElementChild.textContent = localized(name, language);
  }
  renderPool();
}

function coordinate(cell, size) {
  return String.fromCharCode(65 + cell % size) + (1 + Math.floor(cell / size));
}

function renderBoard(board, size, teamIndex, statusFor, disabledFor, activate) {
  const focused = document.activeElement?.parentElement === board
    ? document.activeElement.dataset.cell
    : undefined;
  board.style.setProperty('--size', size);
  board.style.setProperty('--team', colors[teamIndex]);
  const fragment = document.createDocumentFragment();
  function axis(text) {
    const label = document.createElement('span');
    label.className = 'axis';
    label.textContent = text;
    label.setAttribute('aria-hidden', 'true');
    fragment.append(label);
  }

  axis('');
  for (let column = 0; column < size; column++) axis(String.fromCharCode(65 + column));
  for (let cell = 0; cell < size ** 2; cell++) {
    if (cell % size === 0) axis(1 + Math.floor(cell / size));
    const status = statusFor(cell);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cell';
    button.dataset.cell = cell;
    button.dataset.status = status;
    button.textContent = marks[status];
    button.disabled = disabledFor(cell, status);
    button.setAttribute('aria-label', t('cellName', {cell: coordinate(cell, size), status: t(status)}));
    button.addEventListener('click', () => activate(cell));
    fragment.append(button);
  }
  board.replaceChildren(fragment);
  if (focused !== undefined) board.querySelector('[data-cell="' + focused + '"]:enabled')?.focus();
}

function renderPlacement(match) {
  const team = match.teams[match.team];
  const length = fleetSizes[match.size][team.ships.length];
  byId('placement-title').textContent = t('placementTitle', {team: team.name});
  byId('placement-message').textContent = placementVisible
    ? length ? t('placeNext', {length}) : t('fleetReady')
    : t('placementPrivacy', {team: team.name});
  byId('show-placement').hidden = placementVisible;
  byId('placement-tools').hidden = !placementVisible;
  if (!placementVisible) {
    placementBoard.replaceChildren();
    return;
  }
  byId('placement-feedback').textContent = invalidPlacement ? t('invalidPlacement') : '';
  byId('remove-ship').disabled = !team.ships.length;
  byId('lock-fleet').disabled = Boolean(length);
  renderBoard(placementBoard, match.size, match.team,
    cell => team.ships.some(ship => ship.includes(cell)) ? 'occupied' : 'unknown',
    (cell, status) => !length || status === 'occupied',
    cell => {
      const vertical = byId('orientation').value === 'v';
      invalidPlacement = !canPlace(match, cell, vertical);
      if (!invalidPlacement) {
        placeShip(match, cell, vertical);
        save();
      }
      renderPlacement(match);
      if (!byId('lock-fleet').disabled) byId('lock-fleet').focus();
      else if (!invalidPlacement) placementBoard.querySelector('button:enabled')?.focus();
    }
  );
}

function renderScores(match) {
  byId('scores').replaceChildren(...match.teams.map((team, index) => {
    const item = document.createElement('li');
    item.style.setProperty('--team', colors[index]);
    const name = document.createElement('bdi');
    const score = document.createElement('strong');
    const status = document.createElement('small');
    name.textContent = team.name;
    score.textContent = t('points', {count: team.score});
    const remaining = team.ships.filter(ship => ship.some(cell => team.marks[cell] !== 'hit')).length;
    status.textContent = remaining ? t('shipsLeft', {count: remaining}) : t('eliminated');
    if (index === match.team && match.phase === 'play') item.setAttribute('aria-current', 'true');
    item.append(name, score, status);
    return item;
  }));
}

function describeMove(match) {
  const move = match.lastMove;
  if (!move) return t('pickTarget');
  return t(outcomes[move.outcome], {
    team: match.teams[move.team].name,
    target: match.teams[move.target].name,
    cell: coordinate(move.cell, match.size)
  });
}

function renderMatch(match, targetIndex) {
  const finished = match.phase === 'finished';
  byId('target-control').hidden = finished;
  byId('play-area').hidden = finished;
  byId('turn-number').textContent = finished ? '' : t('turnNumber', {number: match.turn});
  byId('turn-title').textContent = finished ? t('finished') : t('turnTitle', {team: match.teams[match.team].name});
  byId('move-status').textContent = describeMove(match);
  renderScores(match);
  if (finished) {
    const best = Math.max(...match.teams.map(team => team.score));
    const leaders = match.teams.filter(team => team.score === best).map(team => team.name);
    byId('move-status').textContent += ' ' + t('leaders', {teams: new Intl.ListFormat(language).format(leaders)});
    targetBoard.replaceChildren();
    return;
  }
  const options = match.teams.flatMap((team, index) =>
    index !== match.team && isAfloat(team) ? [[String(index), team.name]] : []
  );
  setOptions(target, options, String(match.pending?.target ?? targetIndex ?? target.value));
  const index = Number(target.value);
  const defender = match.teams[index];
  renderBoard(targetBoard, match.size, index, cell => defender.marks[cell] ?? 'unknown',
    (cell, status) => status === 'hit' || status === 'miss',
    cell => {
      const {questions, ...position} = match;
      const before = structuredClone(position);
      if (!takeShot(match, index, cell)) return;
      state.history.push({match: before, target: index});
      save();
      render(index);
      if (!match.pending) byId('turn-title').focus();
    }
  );
}

function renderChallenge(match) {
  if (!match?.pending) {
    if (dialog.open) dialog.close();
    openQuestion = null;
    return;
  }
  const {target: index, cell, questionId} = match.pending;
  const question = match.questions.find(entry => entry.id === questionId);
  byId('challenge-title').textContent = t('challengeTitle', {team: match.teams[match.team].name});
  byId('challenge-category').textContent = t('challengeLocation', {
    target: match.teams[index].name,
    cell: coordinate(cell, match.size),
    category: localized(categories[question.category], language)
  });
  byId('challenge-prompt').textContent = localized(question.prompt, language);
  byId('challenge-answer').textContent = localized(question.answer, language);
  if (openQuestion !== match.pending) {
    solution.open = false;
    openQuestion = match.pending;
  }
  if (!dialog.open) {
    dialog.showModal();
    byId('challenge-title').focus();
  }
}

function render(targetIndex) {
  const {match, history} = state;
  const placing = match?.phase === 'placement';
  byId('setup').hidden = Boolean(match);
  byId('question-editor').hidden = Boolean(match);
  byId('placement').hidden = !placing;
  byId('match').hidden = !match || placing;
  byId('restart').hidden = !match;
  undo.hidden = !match || placing;
  undo.disabled = !history.length;
  if (!match) renderSetup();
  else if (placing) renderPlacement(match);
  else renderMatch(match, targetIndex);
  renderChallenge(match);
}

for (const [id, key, read] of [
  ['size', 'size', Number],
  ['team-count', 'count', Number],
  ['age', 'age', String]
]) {
  const field = byId(id);
  field.addEventListener('change', () => {
    config[key] = read(field.value);
    save();
    if (key === 'count') renderNames();
    if (key === 'age') renderPool();
  });
}

byId('setup-form').addEventListener('submit', event => {
  event.preventDefault();
  const pool = questionPool();
  if (!pool.length) return;
  const names = config.names.slice(0, config.count).map((name, index) =>
    name.trim() || t('defaultTeam', {number: index + 1})
  );
  state.match = createMatch({...config, names}, pool);
  save();
  render();
  byId('show-placement').focus();
});

byId('show-placement').addEventListener('click', () => {
  placementVisible = true;
  byId('orientation').value = 'h';
  render();
  byId('orientation').focus();
});
byId('remove-ship').addEventListener('click', () => {
  state.match.teams[state.match.team].ships.pop();
  invalidPlacement = false;
  save();
  render();
  if (byId('remove-ship').disabled) placementBoard.querySelector('button:enabled')?.focus();
});
byId('lock-fleet').addEventListener('click', () => {
  lockFleet(state.match);
  placementVisible = false;
  invalidPlacement = false;
  placementBoard.replaceChildren();
  save();
  render();
  byId(state.match.phase === 'play' ? 'turn-title' : 'show-placement').focus();
});

target.addEventListener('change', () => {
  const selected = target.value;
  renderMatch(state.match, selected);
});

for (const [id, correct] of [['correct', true], ['incorrect', false]]) {
  byId(id).addEventListener('click', () => {
    judgeAnswer(state.match, correct);
    save();
    render();
    byId('turn-title').focus();
  });
}
dialog.addEventListener('cancel', event => event.preventDefault());
for (const button of [undo, byId('undo-question')]) {
  button.addEventListener('click', () => {
    const previous = state.history.pop();
    if (!previous) return;
    state.match = {...previous.match, questions: state.match.questions};
    save();
    render(previous.target);
    byId('turn-title').focus();
  });
}

byId('restart').addEventListener('click', () => {
  if (!confirm(t('confirmRestart'))) return;
  state.match = null;
  state.history = [];
  placementVisible = false;
  invalidPlacement = false;
  placementBoard.replaceChildren();
  targetBoard.replaceChildren();
  save();
  render();
  byId('size').focus();
});

const design = initDesign();
initPage({labels, onLanguageChange(next, translator) {
  design(translator);
  language = next;
  t = translator;
  document.title = localized(game.name, language);
  byId('game-title').textContent = document.title;
  document.querySelector('meta[name="description"]').content = localized(game.description, language);
  localizeEditor(language, t);
  render();
}});
