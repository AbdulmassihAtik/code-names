import codenames from './games/codenames/manifest.mjs';
import memory from './games/memory/manifest.mjs';
import quiz from './games/quiz/manifest.mjs';
import ticTacToe from './games/tic-tac-toe/manifest.mjs';
import theFloor from './games/the-floor/manifest.mjs';

// Registration and display order only. Each game owns its metadata.
export const games = [codenames, theFloor, memory, quiz, ticTacToe];
