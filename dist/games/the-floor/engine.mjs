export function createGame(names, seconds, deck, topic = null) {
  return {version: 1, names, remaining: [seconds * 1000, seconds * 1000], active: 0,
    status: 'ready', deadline: null, blockedUntil: 0, penaltyLeft: 0, deck, cursor: 0, winner: null, topic};
}
export function timeLeft(state, now) {
  const times = [...state.remaining];
  if (state.status === 'running') times[state.active] = Math.max(0, state.deadline - now);
  return times;
}
export function advance(state, action, now) {
  const s = {...state, remaining: timeLeft(state, now)};
  if (s.status === 'running' && s.remaining[s.active] <= 0) {
    return {...s, status: 'finished', winner: 1 - s.active, deadline: null};
  }
  if (action === 'resume' && ['ready', 'paused'].includes(s.status)) {
    s.status = 'running'; s.deadline = now + s.remaining[s.active];
    s.blockedUntil = now + s.penaltyLeft; s.penaltyLeft = 0;
  } else if (action === 'pause' && s.status === 'running') {
    s.penaltyLeft = Math.max(0, s.blockedUntil - now);
    s.status = 'paused'; s.deadline = null;
  } else if (s.status === 'running' && now >= s.blockedUntil) {
    if (action === 'correct') {
      s.active = 1 - s.active; s.cursor = (s.cursor + 1) % s.deck.length;
      s.deadline = now + s.remaining[s.active];
    } else if (action === 'pass') {
      s.cursor = (s.cursor + 1) % s.deck.length; s.blockedUntil = now + 3000;
    }
  }
  return s;
}
export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
