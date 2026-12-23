import {initPage, localized} from '../../shared/i18n.mjs';
import {labels} from './strings.mjs';
import {cards} from './deck.mjs';
import {createGame, advance, timeLeft, shuffle} from './engine.mjs';
import {RoomConnection, roomFromLocation, createRoom, presentationURL} from './room.mjs';

const key = 'asmaa.game.the-floor.v1';
const display = document.body.classList.contains('presentation');
const $ = id => document.getElementById(id);
const preloadedFlags = cards.map(card => {
  const image = new Image();
  image.decoding = 'async';
  image.src = card.image;
  return image;
});
let state = null, optimisticState = null, ownsControl = false, language, t, errorKey = null;
let remote = roomFromLocation(display), connection = null, releaseLocal = null, creatingRoom = false;
const gameNow = () => connection ? connection.now() : Date.now();
const canControl = () => ownsControl && (!remote || (connection?.healthy() && !connection.pending && !connection.stopped));
function showError(message) {
  errorKey = message;
  $('error').hidden = !message;
  $('error').textContent = message ? t(message) : '';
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
  const times = view ? timeLeft(view, now) : [60000, 60000];
  const blocked = view?.status === 'running' && now < view.blockedUntil;
  const card = view ? cards[view.deck[view.cursor]] : null;
  for (let i = 0; i < 2; i++) {
    $('name-' + i).textContent = view?.names[i] || t(i === 0 ? 'playerOne' : 'playerTwo');
    $('clock-' + i).textContent = disconnected ? '—' : (times[i] / 1000).toFixed(1);
    $('player-' + i).classList.toggle('active', view?.status === 'running' && view.active === i);
    $('player-' + i).classList.toggle('winner', view?.status === 'finished' && view.winner === i);
    $('player-' + i).classList.toggle('low', times[i] <= 10000);
  }
  const showPicture = view?.status === 'running' && !blocked && !disconnected;
  $('picture').hidden = !showPicture;
  if (showPicture && $('picture').getAttribute('src') !== card.image) $('picture').src = card.image;
  $('picture').alt = t('imageLabel');
  $('picture-message').hidden = showPicture;
  $('picture-message').textContent = disconnected ? t('roomReconnecting') : blocked ? t('penalty', {seconds: Math.ceil((view.blockedUntil - now) / 1000)}) :
    view?.status === 'finished' ? t('finished', {name: view.names[view.winner]}) : t('hiddenPicture');
  const status = disconnected ? t(connection?.stopped ? 'roomExpired' : 'roomReconnecting') : !view ? t('waiting') : t(view.status, {name: view.names[view.status === 'finished' ? view.winner : view.active]});
  if ($('status').textContent !== status) $('status').textContent = status;
  $('round').textContent = view ? `${view.cursor + 1} / ${cards.length}` : `— / ${cards.length}`;
  $('room-status').hidden = !remote;
  const roomStatus = remote ? t(disconnected ? (connection?.stopped ? 'roomExpired' : 'roomReconnecting') : 'roomConnected') : '';
  if ($('room-status').textContent !== roomStatus) $('room-status').textContent = roomStatus;
  if (display) return;
  $('create-room').hidden = Boolean(remote);
  $('create-room').disabled = creatingRoom || Boolean(state?.status === 'running');
  $('room-sharing').hidden = !remote || !remote.valid;
  $('connection-hint').textContent = t(remote ? 'roomInstructions' : 'connection');
  $('answer').textContent = card && view.status !== 'ready' ? localized(card.answer, language) : '—';
  $('correct').disabled = $('pass').disabled = !canControl() || view?.status !== 'running' || blocked;
  $('pause').disabled = !canControl() || view?.status !== 'running';
  $('resume').disabled = !canControl() || !['ready', 'paused'].includes(view?.status);
  $('new-game').disabled = !canControl();
}
function connectRoom() {
  state = null; optimisticState = null; ownsControl = !display;
  if (!remote.valid || (!display && !remote.token)) { ownsControl = false; showError('roomForbidden'); render(); return; }
  if (!display) {
    document.body.classList.add('room-controller');
    const url = presentationURL(remote.room);
    $('presentation-link').href = url; $('room-link').value = url;
  }
  connection = new RoomConnection(remote, next => {
    optimisticState = null;
    state = valid(next) ? next : null;
    if (!display && state && !$('one').value && !$('two').value) {
      $('one').value = state.names[0]; $('two').value = state.names[1];
    }
    render();
  }, message => { if (message) optimisticState = null; showError(message); render(); });
  connection.connect();
}
initPage({labels, onLanguageChange: (lang, translate) => {
  language = lang; t = translate; document.title = `${t('title')} · ${t(display ? 'displayHint' : 'control')}`;
  if (!display) {
    $('one').placeholder = t('playerOne'); $('two').placeholder = t('playerTwo');
  }
  showError(errorKey); render();
}});
if (remote) connectRoom();
else state = read();
render();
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
setInterval(() => {
  if (!remote && ownsControl && state?.status === 'running' && Date.now() >= state.deadline) act('tick');
  else render();
}, 50);
