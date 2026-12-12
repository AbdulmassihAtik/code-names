export const fleetSizes = {6: [3, 2, 1], 8: [4, 3, 2]};

export function createMatch(config, questionPool) {
  return {
    size: config.size,
    age: config.age,
    categories: config.categories,
    questions: questionPool,
    teams: config.names.map(name => ({name, ships: [], marks: {}, score: 0})),
    phase: 'placement',
    team: 0,
    turn: 1,
    pending: null,
    usedQuestions: [],
    lastMove: null
  };
}

export function shipCells(size, start, length, vertical) {
  const row = Math.floor(start / size);
  const column = start % size;
  if (start < 0 || row >= size || (vertical ? row : column) + length > size) return [];
  return Array.from({length}, (_, index) => start + index * (vertical ? size : 1));
}

export function canPlace(match, start, vertical) {
  if (match.phase !== 'placement' || !Number.isInteger(start)) return false;
  const {ships} = match.teams[match.team];
  const length = fleetSizes[match.size][ships.length];
  if (!length) return false;
  const cells = shipCells(match.size, start, length, vertical);
  return cells.length > 0 && !cells.some(cell => ships.some(ship => ship.includes(cell)));
}

export function placeShip(match, start, vertical) {
  const {ships} = match.teams[match.team];
  if (canPlace(match, start, vertical)) {
    ships.push(shipCells(match.size, start, fleetSizes[match.size][ships.length], vertical));
  }
}

export function lockFleet(match) {
  if (match.phase !== 'placement' || match.teams[match.team].ships.length !== fleetSizes[match.size].length) return;
  if (match.team < match.teams.length - 1) {
    match.team++;
    return;
  }
  match.team = 0;
  match.phase = 'play';
}

export function isAfloat(team) {
  return team.ships.some(ship => ship.some(cell => team.marks[cell] !== 'hit'));
}

function finishMove(match, target, cell, outcome, points = 0) {
  match.teams[match.team].score += points;
  match.lastMove = {team: match.team, target, cell, outcome, points};
  if (match.teams.filter(isAfloat).length === 1) {
    match.phase = 'finished';
    return;
  }
  do {
    match.team = (match.team + 1) % match.teams.length;
  } while (!isAfloat(match.teams[match.team]));
  match.turn++;
}

export function takeShot(match, target, cell, random = Math.random) {
  if (match.phase !== 'play' || match.pending || target === match.team ||
      !Number.isInteger(cell) || cell < 0 || cell >= match.size ** 2) return false;
  const defender = match.teams[target];
  if (!defender || !isAfloat(defender) || ['hit', 'miss'].includes(defender.marks[cell])) return false;

  if (!defender.ships.some(ship => ship.includes(cell))) {
    defender.marks[cell] = 'miss';
    finishMove(match, target, cell, 'miss');
    return true;
  }

  let available = match.questions.filter(question => !match.usedQuestions.includes(question.id));
  if (!available.length) {
    const previous = match.usedQuestions.at(-1);
    match.usedQuestions = [];
    available = match.questions.filter(question => question.id !== previous);
    if (!available.length) available = match.questions;
  }
  const question = available[Math.floor(random() * available.length)];
  defender.marks[cell] = 'revealed';
  match.pending = {target, cell, questionId: question.id};
  return true;
}

export function judgeAnswer(match, correct) {
  if (!match.pending) return;
  const {target, cell, questionId} = match.pending;
  const defender = match.teams[target];
  let outcome = 'incorrect';
  let points = 0;
  if (correct) {
    defender.marks[cell] = 'hit';
    const ship = defender.ships.find(cells => cells.includes(cell));
    const sunk = ship.every(part => defender.marks[part] === 'hit');
    outcome = sunk ? 'sunk' : 'hit';
    points = sunk ? 2 : 1;
  }
  match.usedQuestions.push(questionId);
  match.pending = null;
  finishMove(match, target, cell, outcome, points);
}
