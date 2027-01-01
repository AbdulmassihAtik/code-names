import {subjects} from './words.mjs';
import {groups as legacyGroups} from './words-v1.mjs';

export const edition = 2;

export const teams = ['R', 'B', 'G', 'Y'];
export const difficulties = ['easy', 'normal', 'hard'];
export const sizes = [4, 5, 6, 7, 8];
export const extras = (count,sequential) => sequential ? count*(count-1)/2 : 0;
export const maximum = (size,count,sequential=false) => Math.floor((size**2-2-extras(count,sequential))/count);
export const recommended = (size,count,sequential=false) =>
  Math.min(maximum(size,count,sequential),Math.round(size**2*.76/count));
export const teamTarget = (board,role) => board.target+(board.sequential?board.count-1-teams.indexOf(role):0);

export function valid(config) {
  const {seed, count, size, difficulty, target} = config ?? {};
  return (config?.edition === undefined || [1,edition].includes(config.edition)) &&
    typeof seed === 'string' && seed.length <= 48 && seed.trim() === seed && !!seed &&
    [2,3,4].includes(count) && sizes.includes(size) && difficulties.includes(difficulty) &&
    (config.sequential===undefined || typeof config.sequential==='boolean') &&
    Number.isInteger(target) && target >= 2 && target <= maximum(size,count,config.sequential);
}

// FNV-style string mixing followed by Mulberry32. Keep all sampling local to this seed.
function shuffler(seed) {
  let n = 2166136261;
  for (let i=0; i<seed.length; i++) n = Math.imul(n ^ seed.charCodeAt(i), 16777619);
  function random() {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  return items => {
    const copy = items.slice();
    for (let i=copy.length-1; i>0; i--) {
      const j = Math.floor(random() * (i+1));
      [copy[i],copy[j]] = [copy[j],copy[i]];
    }
    return copy;
  };
}

export function generate(config) {
  if (!valid(config)) throw new RangeError('Invalid board settings');
  const {seed, size, count, target, difficulty} = config;
  const version = config.edition ?? edition;
  const shuffle = shuffler(`v${version}|${size}|${count}|${difficulty}|${target}|${seed.normalize('NFC')}`);
  // Deal from distinct subjects before revisiting any of them. A shuffled
  // round keeps a small board varied without prescribing which teams get what.
  const pool = version===1 ? shuffle(legacyGroups) : [];
  const buckets = version===1 ? [] : subjects.map(shuffle);
  const roles = shuffle(teams.slice(0,count));
  const cards = [];
  function deal(...owners) {
    if (!pool.length) {
      for (const bucket of shuffle(buckets)) pool.push(bucket.pop());
    }
    const words = shuffle(pool.pop());
    owners.forEach((role,i) => cards.push({...words[i], role}));
  }

  // Every deal uses a fresh context. Rotate rivals so all teams receive
  // the same number of contested words, even with three teams.
  roles.forEach((team,i) => {
    let left = target;
    if (difficulty === 'easy') {
      while (left > 0) {
        if (left === 2 || left === 4) { deal(team,team); left -= 2; }
        else { deal(team,team,team); left -= 3; }
      }
    } else if (difficulty === 'normal') {
      // Like the first three printed boards, give a seven-word team three
      // pairs and one flexible word. Always leave room for an original clue.
      const pairs = version===1 ? Math.floor(target/3) : Math.floor((target-1)/2);
      for (let j=0; j<pairs; j++) deal(team,team);
      left -= pairs * 2;
    } else {
      let step = 0;
      const rival = () => roles[(i + 1 + step++ % (count-1)) % count];
      while (left >= 3) { deal(team,team,rival()); left -= 3; }
      if (left === 2) { deal(team,rival()); left = 0; }
    }
    while (left-- > 0) deal(team);
  });
  // Deal the unequal extras separately so rival assignments stay balanced.
  if(config.sequential){
    for(const role of teams.slice(0,count)){
      for(let n=target;n<teamTarget(config,role);n++)deal(role);
    }
  }
  deal('X');
  while (cards.length < size ** 2) deal('N');
  return {custom:true, size, target, ...(config.sequential?{sequential:true}:{limit:target+3}), count, cards:shuffle(cards)};
}
