import {initDesign} from '../../shared/design.mjs';
import {initPage, localized} from '../../shared/i18n.mjs';
import {labels} from './strings.mjs';
import {cards} from './deck.mjs';
import {categories, difficulties, allDifficultyLevels, defaultTopic, findCategory, normalizeTopic, selectDeckIndices} from './config.mjs';
import {createGame, advance, timeLeft, shuffle} from './engine.mjs';
import {RoomConnection, roomFromLocation, createRoom, presentationURL} from './room.mjs';

const key = 'asmaa.game.the-floor.v1';
const display = document.body.classList.contains('presentation');
const $ = id => document.getElementById(id);
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const setHidden = (el, hidden) => { if (el.hidden !== hidden) el.hidden = hidden; };
const setDisabled = (el, disabled) => { if (el.disabled !== disabled) el.disabled = disabled; };
const narrowQuery = window.matchMedia('(max-width: 760px)');
const preloaded = new Map();
let state = null, optimisticState = null, ownsControl = false, language, t, errorKey = null;
let remote = roomFromLocation(display), connection = null, releaseLocal = null, creatingRoom = false;
let tickTimer = null, warmDeckRef = null, warmCursor = -1;
let draftTopic = {category: defaultTopic.category, subcategories: [...defaultTopic.subcategories], difficulties: [...defaultTopic.difficulties]};
let draftTouched = false;
const gameNow = () => connection ? connection.now() : Date.now();
const canControl = () => !creatingRoom && ownsControl && (!remote || (connection?.healthy() && !connection.pending && !connection.stopped));
const pictureVisible = () => display || !(document.body.classList.contains('room-controller') && narrowQuery.matches);

function warmCard(index, eager = false) {
  if (!pictureVisible() || index < 0 || index >= cards.length) return;
  let img = preloaded.get(index);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = cards[index].image;
    preloaded.set(index, img);
  }
  if (eager && img.decode) img.decode().catch(() => {});
}
function warmDeck(view) {
  if (!pictureVisible() || !view?.deck?.length) return;
  const deck = view.deck;
  // Clock ticks share a deck and cursor. Only decode when the prompt changes.
  if (warmDeckRef === deck && warmCursor === view.cursor) return;
  warmDeckRef = deck;
  warmCursor = view.cursor;
  const upcoming = new Set();
  for (let i = 0; i < Math.min(7, deck.length); i++) {
    const index = deck[(view.cursor + i) % deck.length];
    upcoming.add(index);
    warmCard(index, i < 4);
  }
  for (const index of preloaded.keys()) if (!upcoming.has(index)) preloaded.delete(index);
}
function syncTicker(running) {
  if (running && !tickTimer) {
    tickTimer = setInterval(() => {
      if (!remote && ownsControl && state?.status === 'running' && Date.now() >= state.deadline) act('tick');
      else render();
    }, 50);
  } else if (!running && tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
}
function showError(message) {
  errorKey = message;
  setHidden($('error'), !message);
  setText($('error'), message ? t(message) : '');
}
function valid(s) {
  return s?.version === 1 && Array.isArray(s.names) && s.names.length === 2 &&
    s.names.every(n => typeof n === 'string' && n.length <= 32) &&
    Array.isArray(s.remaining) && s.remaining.length === 2 && s.remaining.every(n => Number.isFinite(n) && n >= 0 && n <= 60000) &&
    [0, 1].includes(s.active) && ['ready', 'running', 'paused', 'finished'].includes(s.status) &&
    (s.status !== 'running' || Number.isFinite(s.deadline)) &&
    Number.isFinite(s.blockedUntil) && Number.isFinite(s.penaltyLeft) &&
    Array.isArray(s.deck) && s.deck.length > 0 && s.deck.length <= cards.length && new Set(s.deck).size === s.deck.length &&
    s.deck.every(i => Number.isInteger(i) && i >= 0 && i < cards.length) &&
    Number.isInteger(s.cursor) && s.cursor >= 0 && s.cursor < s.deck.length &&
    (s.status !== 'finished' || [0, 1].includes(s.winner)) &&
    (s.topic == null || normalizeTopic(s.topic) !== null);
}
function read() {
  try { const s = JSON.parse(localStorage.getItem(key)); return valid(s) ? s : null; }
  catch { return null; }
}
function publish(next) {
  try { localStorage.setItem(key, JSON.stringify(next)); state = next; }
  catch { ownsControl = false; showError('storageError'); }
  render();
}
function act(action) {
  if (!canControl() || !state) return;
  if (remote) {
    const preview = advance(state, action, gameNow());
    if (connection.command({action})) optimisticState = preview;
    render();
    return;
  }
  publish(advance(state, action, Date.now()));
}
function hydrateTopicFromState(nextState) {
  if (display || draftTouched || !nextState?.topic) return;
  const normalized = normalizeTopic(nextState.topic);
  if (normalized) {
    draftTopic = normalized;
    renderSetup();
  }
}
function formatDifficulties(levels, verbose = false) {
  if (!Array.isArray(levels) || !levels.length) return '';
  if (levels.length === allDifficultyLevels.length) return t('allDifficulties');
  const findDiff = lv => difficulties.find(d => d.id === lv);
  if (levels.length === 1) {
    const d = findDiff(levels[0]);
    return d ? localized(d.label, language) : '';
  }
  const contiguous = levels.every((v, i) => i === 0 || v === levels[i - 1] + 1);
  if (contiguous) {
    const first = findDiff(levels[0]);
    const last = findDiff(levels[levels.length - 1]);
    const base = t('difficultyRange', {
      from: localized(first.short, language),
      to: localized(last.short, language)
    });
    if (!verbose) return base;
    const firstWord = localized(first.label, language).split(' · ')[1];
    const lastWord = localized(last.label, language).split(' · ')[1];
    return firstWord && lastWord ? `${base} · ${firstWord} – ${lastWord}` : base;
  }
  const sep = language === 'ar' ? '، ' : ', ';
  const list = levels.map(lv => localized(findDiff(lv).short, language)).join(sep);
  return t('difficultyList', {list});
}
function formatTopic(topic) {
  const normalized = topic ? normalizeTopic(topic) : null;
  if (!normalized) return t('topicDefault');
  const cat = findCategory(normalized.category);
  if (!cat) return t('topicDefault');
  const parts = [localized(cat.label, language)];
  if (normalized.subcategories.length < cat.subcategories.length) {
    const sep = language === 'ar' ? '، ' : ', ';
    const names = normalized.subcategories
      .map(id => cat.subcategories.find(s => s.id === id))
      .filter(Boolean)
      .map(s => localized(s.label, language));
    if (names.length) parts.push(names.join(sep));
  }
  const diffText = formatDifficulties(normalized.difficulties, false);
  if (diffText) parts.push(diffText);
  return parts.join(' · ');
}
function promptAltFor(card, topic) {
  const catId = card?.category || topic?.category;
  const cat = catId ? findCategory(catId) : null;
  return cat ? localized(cat.promptLabel, language) : t('imageLabel');
}
function renderSetup() {
  if (display || !t) return;
  const catSelect = $('category');
  const currentCat = findCategory(draftTopic.category) ?? categories[0];
  if (catSelect.options.length !== categories.length) {
    catSelect.textContent = '';
    for (const cat of categories) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      catSelect.appendChild(opt);
    }
  }
  for (let i = 0; i < categories.length; i++) {
    setText(catSelect.options[i], localized(categories[i].label, language));
  }
  if (catSelect.value !== currentCat.id) catSelect.value = currentCat.id;

  const selectedSet = new Set(draftTopic.subcategories);
  const subContainer = $('subcategories');
  subContainer.textContent = '';
  for (const sub of currentCat.subcategories) {
    const checked = selectedSet.has(sub.id);
    const label = document.createElement('label');
    label.className = 'chip' + (checked ? ' selected' : '');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = sub.id;
    box.checked = checked;
    box.addEventListener('change', () => {
      draftTouched = true;
      const set = new Set(draftTopic.subcategories);
      if (box.checked) set.add(sub.id);
      else set.delete(sub.id);
      draftTopic.subcategories = currentCat.subcategories.map(s => s.id).filter(id => set.has(id));
      renderSetup();
      render();
    });
    const span = document.createElement('span');
    span.textContent = localized(sub.label, language);
    label.append(box, span);
    subContainer.appendChild(label);
  }
  setDisabled($('select-all-subs'), draftTopic.subcategories.length >= currentCat.subcategories.length);

  const diffSet = new Set(draftTopic.difficulties);
  const diffContainer = $('difficulty');
  diffContainer.textContent = '';
  const levelDiffs = difficulties.filter(d => d.id !== 'all');
  for (const diff of levelDiffs) {
    const active = diffSet.has(diff.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'diff-btn' + (active ? ' active' : '');
    btn.setAttribute('aria-pressed', String(active));
    btn.setAttribute('aria-label', localized(diff.label, language));
    btn.textContent = localized(diff.short, language);
    btn.addEventListener('click', () => {
      draftTouched = true;
      const next = new Set(draftTopic.difficulties);
      if (next.has(diff.id)) next.delete(diff.id);
      else next.add(diff.id);
      draftTopic.difficulties = allDifficultyLevels.filter(lv => next.has(lv));
      renderSetup();
      render();
    });
    diffContainer.appendChild(btn);
  }
  setDisabled($('select-all-diffs'), draftTopic.difficulties.length >= allDifficultyLevels.length);
  setText($('difficulty-note'), formatDifficulties(draftTopic.difficulties, true));

  const count = selectDeckIndices(draftTopic).length;
  const summary = $('pool-summary');
  summary.classList.toggle('empty', count === 0);
  const emptyKey = !draftTopic.subcategories.length && !draftTopic.difficulties.length
    ? 'poolEmptyBoth'
    : !draftTopic.difficulties.length
      ? 'poolEmptyDifficulty'
      : 'poolEmpty';
  setText(summary, count > 0 ? t('poolCount', {count}) : t(emptyKey));
}
function render() {
  if (!t) return;
  const now = gameNow();
  const disconnected = remote && !connection?.healthy();
  const current = (!display && optimisticState) ? optimisticState : state;
  // Both screens derive expiry from the same deadline, even if a background tab is throttled.
  const view = current ? advance(current, 'tick', now) : null;
  if (!remote && ownsControl && state?.status === 'running' && view?.status === 'finished') {
    publish(view);
    return;
  }
  const running = !disconnected && view?.status === 'running';
  syncTicker(running);
  connection?.setActive(running);
  if (!disconnected) warmDeck(view);
  const times = view ? timeLeft(view, now) : [60000, 60000];
  const blocked = running && now < view.blockedUntil;
  const card = view ? cards[view.deck[view.cursor]] : null;
  const activeTopic = view?.topic ?? (display ? null : draftTopic);
  setText($('topic-label'), formatTopic(activeTopic));
  const draftCount = display ? 0 : selectDeckIndices(draftTopic).length;
  const totalDeck = view ? view.deck.length : (draftCount || selectDeckIndices(defaultTopic).length);
  setText($('round'), view ? `${view.cursor + 1} / ${totalDeck}` : `— / ${totalDeck}`);
  for (let i = 0; i < 2; i++) {
    setText($('name-' + i), view?.names[i] || t(i === 0 ? 'playerOne' : 'playerTwo'));
    setText($('clock-' + i), disconnected ? '—' : (times[i] / 1000).toFixed(1));
    $('player-' + i).classList.toggle('active', running && view.active === i);
    $('player-' + i).classList.toggle('winner', !disconnected && view?.status === 'finished' && view.winner === i);
    $('player-' + i).classList.toggle('low', !disconnected && times[i] <= 10000);
  }
  const terminal = connection?.stopReason || (remote && !connection ? errorKey : null);
  const disconnectKey = terminal || 'roomReconnecting';
  const penalty = blocked ? t('penalty', {seconds: Math.ceil((view.blockedUntil - now) / 1000)}) : '';
  const showPicture = running && !blocked;
  const showImage = showPicture && pictureVisible();
  const picture = $('picture');
  if (picture.hasAttribute('src') && (!showImage || picture.getAttribute('src') !== card.image)) {
    picture.removeAttribute('src');
  }
  setHidden(picture, !showImage);
  const alt = promptAltFor(card, activeTopic);
  if ($('picture').alt !== alt) $('picture').alt = alt;
  if (showImage && !picture.hasAttribute('src')) picture.src = card.image;
  setHidden($('picture-message'), showPicture);
  setText($('picture-message'), disconnected ? t(disconnectKey) : blocked ? penalty :
    view?.status === 'finished' ? t('finished', {name: view.names[view.winner]}) : t('hiddenPicture'));
  const status = disconnected ? t(disconnectKey) : !view ? t('waiting') : t(view.status, {name: view.names[view.status === 'finished' ? view.winner : view.active]});
  setText($('status'), blocked && !pictureVisible() ? status + ' · ' + penalty : status);
  setHidden($('room-status'), !remote);
  setText($('room-status'), remote ? t(disconnected ? disconnectKey : 'roomConnected') : '');
  if (display) return;
  setHidden($('create-room'), Boolean(remote));
  setDisabled($('create-room'), creatingRoom || running);
  setHidden($('room-sharing'), !remote || Boolean(terminal));
  setHidden($('room-recovery'), !terminal);
  setHidden($('presentation-link'), Boolean(terminal));
  setHidden($('connection-hint'), Boolean(terminal));
  setText($('connection-hint'), t(remote ? 'roomInstructions' : 'connection'));
  setText($('answer'), !disconnected && card && view.status !== 'ready' ? localized(card.answer, language) : '—');
  const judgingDisabled = !canControl() || view?.status !== 'running' || blocked;
  setDisabled($('correct'), judgingDisabled);
  setDisabled($('pass'), judgingDisabled);
  setDisabled($('pause'), !canControl() || view?.status !== 'running');
  setDisabled($('resume'), !canControl() || !['ready', 'paused'].includes(view?.status));
  setDisabled($('new-game'), !canControl() || draftCount === 0);
}
function connectRoom() {
  showError(null);
  state = null; optimisticState = null; ownsControl = !display;
  if (!remote.valid || (!display && !remote.token)) { ownsControl = false; showError(display ? 'roomExpired' : 'roomForbidden'); render(); return; }
  if (!display) {
    document.body.classList.add('room-controller');
    const url = presentationURL(remote.room);
    $('presentation-link').href = url; $('room-link').value = url;
  }
  connection = new RoomConnection(remote, ({state: next, hasState, status}) => {
    if (hasState) {
      optimisticState = null;
      state = valid(next) ? next : null;
      if (!display && state && !$('one').value && !$('two').value) {
        $('one').value = state.names[0]; $('two').value = state.names[1];
      }
      hydrateTopicFromState(state);
    } else if (status) {
      optimisticState = null;
    }
    showError(status ?? null);
    render();
  });
  connection.connect();
}
const design = initDesign();
initPage({labels, onLanguageChange: (lang, translate) => {
  design(translate);
  language = lang; t = translate; document.title = `${t('title')} · ${t(display ? 'displayHint' : 'control')}`;
  $('picture').alt = t('imageLabel');
  if (!display) {
    $('one').placeholder = t('playerOne'); $('two').placeholder = t('playerTwo');
    renderSetup();
  }
  showError(errorKey); render();
}});
if (remote) connectRoom();
else { state = read(); hydrateTopicFromState(state); warmDeck(state); }
render();
narrowQuery.addEventListener('change', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
window.addEventListener('storage', event => {
  if (remote) return;
  if (event.key === key || event.key === null) { state = read(); render(); }
});
if (display) {
  $('fullscreen').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { showError('fullscreenError'); }
  });
} else {
  $('category').addEventListener('change', event => {
    const cat = findCategory(event.target.value);
    if (!cat) return;
    draftTouched = true;
    draftTopic = {
      category: cat.id,
      subcategories: cat.subcategories.map(s => s.id),
      difficulties: [...draftTopic.difficulties]
    };
    renderSetup();
    render();
  });
  $('select-all-subs').addEventListener('click', () => {
    const cat = findCategory(draftTopic.category);
    if (!cat) return;
    draftTouched = true;
    draftTopic.subcategories = cat.subcategories.map(s => s.id);
    renderSetup();
    render();
  });
  $('select-all-diffs').addEventListener('click', () => {
    draftTouched = true;
    draftTopic.difficulties = [...allDifficultyLevels];
    renderSetup();
    render();
  });
  $('create-room').addEventListener('click', async () => {
    if (creatingRoom || remote || (state?.status === 'running' && gameNow() < state.deadline)) return;
    creatingRoom = true; render();
    try {
      const credentials = await createRoom();
      remote = {...credentials, valid: true};
      const hash = new URLSearchParams({room: remote.room, control: remote.token});
      history.replaceState(null, '', '#' + hash);
      releaseLocal?.(); connectRoom();
    } catch (error) { showError(error.message === 'roomSignIn' ? 'roomSignIn' : 'roomUnavailable'); }
    finally { creatingRoom = false; render(); }
  });
  $('copy-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('room-link').value); $('share-feedback').textContent = t('roomCopied'); }
    catch { $('room-link').focus(); $('room-link').select(); $('share-feedback').textContent = t('roomCopyManual'); }
  });
  for (const action of ['correct', 'pass', 'pause', 'resume']) $(action).addEventListener('click', () => act(action));
  $('setup').addEventListener('submit', event => {
    event.preventDefault();
    if (!canControl()) return;
    const topic = normalizeTopic(draftTopic);
    const matching = topic ? selectDeckIndices(topic) : [];
    if (!topic || !matching.length) return;
    const inProgress = state?.status === 'paused' || (state?.status === 'running' && gameNow() < state.deadline);
    if (inProgress && !window.confirm(t('confirmReset'))) return;
    const names = [$('one').value.trim() || t('playerOne'), $('two').value.trim() || t('playerTwo')];
    if (remote) {
      connection.command({action: 'prepare', names, seconds: Number($('duration').value), topic});
      $('room-sharing').open = false; render(); return;
    }
    publish(createGame(names, Number($('duration').value), shuffle(matching), topic));
  });
  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest('input, select, textarea, button, a, summary, label')) return;
    const action = {ArrowLeft: 'correct', ArrowRight: 'pass', ' ': $('pause').disabled ? 'resume' : 'pause'}[event.key];
    if (action && !$(action).disabled) { event.preventDefault(); act(action); }
  });
  if (state) {
    $('one').value = state.names[0]; $('two').value = state.names[1];
  }
  // Hold a browser-managed exclusive lock for this document's lifetime.
  // A second controller stays read-only; closing this tab releases the lock.
  if (!remote && !navigator.locks) showError('storageError');
  else if (!remote) navigator.locks.request(key + '.controller', {ifAvailable: true}, async lock => {
    if (remote) return;
    if (!lock) { showError('locked'); return; }
    try {
      localStorage.setItem(key + '.probe', '1'); localStorage.removeItem(key + '.probe');
    } catch { showError('storageError'); return; }
    ownsControl = true; state = read(); hydrateTopicFromState(state); render();
    await new Promise(resolve => { releaseLocal = resolve; });
  }).catch(() => showError('storageError'));
}
