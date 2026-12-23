import {initPage, localized} from '../../shared/i18n.mjs';
import {labels} from './strings.mjs';
import {cards} from './deck.mjs';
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
let tickTimer = null, idlePreloadScheduled = false;
const gameNow = () => connection ? connection.now() : Date.now();
const canControl = () => ownsControl && (!remote || (connection?.healthy() && !connection.pending && !connection.stopped));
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
  if (!pictureVisible()) return;
  if (view?.deck?.length) {
    const count = Math.min(4, view.deck.length);
    for (let i = 0; i < count; i++) warmCard(view.deck[(view.cursor + i) % view.deck.length], true);
  }
  if (idlePreloadScheduled || preloaded.size >= cards.length) return;
  idlePreloadScheduled = true;
  const schedule = window.requestIdleCallback || (fn => setTimeout(fn, 250));
  schedule(() => {
    idlePreloadScheduled = false;
    if (!pictureVisible()) return;
    for (let i = 0; i < cards.length; i++) warmCard(i, false);
  });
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
    Array.isArray(s.deck) && s.deck.length === cards.length && new Set(s.deck).size === cards.length &&
    s.deck.every(i => Number.isInteger(i) && i >= 0 && i < cards.length) &&
    Number.isInteger(s.cursor) && s.cursor >= 0 && s.cursor < s.deck.length &&
    (s.status !== 'finished' || [0, 1].includes(s.winner));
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
  for (let i = 0; i < 2; i++) {
    setText($('name-' + i), view?.names[i] || t(i === 0 ? 'playerOne' : 'playerTwo'));
    setText($('clock-' + i), disconnected ? '—' : (times[i] / 1000).toFixed(1));
    $('player-' + i).classList.toggle('active', view?.status === 'running' && view.active === i);
    $('player-' + i).classList.toggle('winner', view?.status === 'finished' && view.winner === i);
    $('player-' + i).classList.toggle('low', times[i] <= 10000);
  }
  const disconnectKey = connection?.stopReason || (connection?.stopped ? 'roomExpired' : 'roomReconnecting');
  const showPicture = running && !blocked;
  setHidden($('picture'), !showPicture);
  if (showPicture && $('picture').getAttribute('src') !== card.image) $('picture').src = card.image;
  setHidden($('picture-message'), showPicture);
  setText($('picture-message'), disconnected ? t(disconnectKey) : blocked ? t('penalty', {seconds: Math.ceil((view.blockedUntil - now) / 1000)}) :
    view?.status === 'finished' ? t('finished', {name: view.names[view.winner]}) : t('hiddenPicture'));
  const status = disconnected ? t(disconnectKey) : !view ? t('waiting') : t(view.status, {name: view.names[view.status === 'finished' ? view.winner : view.active]});
  setText($('status'), status);
  setText($('round'), view ? `${view.cursor + 1} / ${cards.length}` : `— / ${cards.length}`);
  setHidden($('room-status'), !remote);
  setText($('room-status'), remote ? t(disconnected ? disconnectKey : 'roomConnected') : '');
  if (display) return;
  setHidden($('create-room'), Boolean(remote));
  setDisabled($('create-room'), creatingRoom || Boolean(state?.status === 'running'));
  setHidden($('room-sharing'), !remote || !remote.valid);
  setText($('connection-hint'), t(remote ? 'roomInstructions' : 'connection'));
  setText($('answer'), card && view.status !== 'ready' ? localized(card.answer, language) : '—');
  const judgingDisabled = !canControl() || view?.status !== 'running' || blocked;
  setDisabled($('correct'), judgingDisabled);
  setDisabled($('pass'), judgingDisabled);
  setDisabled($('pause'), !canControl() || view?.status !== 'running');
  setDisabled($('resume'), !canControl() || !['ready', 'paused'].includes(view?.status));
  setDisabled($('new-game'), !canControl());
}
function connectRoom() {
  state = null; optimisticState = null; ownsControl = !display;
  if (!remote.valid || (!display && !remote.token)) { ownsControl = false; showError('roomForbidden'); render(); return; }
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
    } else if (status) {
      optimisticState = null;
    }
    showError(status ?? null);
    render();
  });
  connection.connect();
}
initPage({labels, onLanguageChange: (lang, translate) => {
  language = lang; t = translate; document.title = `${t('title')} · ${t(display ? 'displayHint' : 'control')}`;
  $('picture').alt = t('imageLabel');
  if (!display) {
    $('one').placeholder = t('playerOne'); $('two').placeholder = t('playerTwo');
  }
  showError(errorKey); render();
}});
if (remote) connectRoom();
else { state = read(); warmDeck(state); }
render();
narrowQuery.addEventListener('change', () => warmDeck((!display && optimisticState) ? optimisticState : state));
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
  $('create-room').addEventListener('click', async () => {
    if (creatingRoom || state?.status === 'running') return;
    creatingRoom = true; render();
    try {
      const credentials = await createRoom();
      remote = {...credentials, valid: true};
      const hash = new URLSearchParams({room: remote.room, control: remote.token});
      history.replaceState(null, '', '#' + hash);
      releaseLocal?.(); connectRoom();
    } catch { showError('roomUnavailable'); }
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
    if (state && ['running', 'paused'].includes(state.status) && !window.confirm(t('confirmReset'))) return;
    const names = [$('one').value.trim() || t('playerOne'), $('two').value.trim() || t('playerTwo')];
    if (remote) {
      connection.command({action: 'prepare', names, seconds: Number($('duration').value)});
      $('room-sharing').open = false; render(); return;
    }
    publish(createGame(names, Number($('duration').value), shuffle(cards.map((_, i) => i))));
  });
  document.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest('input, select, textarea, button, a, summary')) return;
    const action = {ArrowLeft: 'correct', ArrowRight: 'pass', ' ': state?.status === 'running' ? 'pause' : 'resume'}[event.key];
    if (action) { event.preventDefault(); act(action); }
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
    ownsControl = true; state = read(); render();
    await new Promise(resolve => { releaseLocal = resolve; });
  }).catch(() => showError('storageError'));
}
