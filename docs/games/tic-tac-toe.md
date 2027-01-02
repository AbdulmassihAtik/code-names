# Tic-tac-toe specification

Code: [dist/games/tic-tac-toe/](../../dist/games/tic-tac-toe/). Public page:
`/games/tic-tac-toe/`. Shared contracts: [global specification](../../SPEC.md).

## Current status

A local pass-and-play demo for two to four people on a classic 3×3 board. X
opens each round and alternates turns with O. A horizontal, vertical, or diagonal
line of three matching marks wins. A full board with no winner is a draw.

| People | X | O |
|---|---|---|
| 2 | Player 1 | Player 2 |
| 3 | Players 1 and 3 | Player 2 |
| 4 | Players 1 and 3 | Players 2 and 4 |

On each side, teammates alternate who places that side's mark, beginning with
the lower-numbered player. The game shows each side's roster and announces the
current player and mark. Everyone uses the same rules without an age setting.

The board starts empty with two players. **New round** clears the board and
keeps the player count. Changing the player count starts an empty round with
the new roster. Local state exists only in memory and resets on page reload.
The game uses the shared language and appearance preferences. Language changes
translate the existing board and controls in place, preserving focus, marks,
and whose turn it is. Columns follow the document's reading direction.

`app.mjs` owns the round and interface updates. `strings.mjs` owns game labels,
`style.css` owns the responsive board, and `manifest.mjs` supplies bilingual
catalog copy, the page description, and `demo: true` so the library marks the
card as a demo and renders it in the separate demo games section below the main
games. The game page
displays the shared bilingual demo badge beside its heading.

## Acceptance checks

- The library card opens this game's URL, which also loads directly.
- Check the roster and turn order with two, three, and four people.
- Complete wins for both sides, including rows, columns, and diagonals. The
  board highlights a winning line and rejects further moves. A full board
  without a winning line shows a draw. Occupied cells reject extra moves.
- Restart and change the player count during a round. Check the board is empty
  and player 1 (X) starts.
- Play with Tab and Enter or Space, and check the phone layout and appearance
  controls. Empty and occupied cells have accessible row and column labels.
- Switch between Arabic and German during a round. Verify text, layout
  direction, focus, the current player, and existing marks.
- **All games** returns to the library without changing another game's saves.

## Shared navigation

The logo returns to the library. The localized design slider shares the
Studio, Arcade and Index preference without resetting play.

## Change history

- 2026-12-11T21:48:39Z - Created a minimal game-owned specification for the existing
  navigation placeholder; no gameplay or website behavior changed.

- 2026-12-11T22:31:02Z - Replaced the placeholder with a bilingual local demo
  for two to four people, with rotating teammates, classic wins and draws,
  and in-memory rounds.

- 2026-12-12T19:13:52Z - Marked the manifest with `demo: true` and added the
  shared bilingual demo badge to the game page heading.

- 2026-12-12T23:27:06Z - Added library preview metadata and the shared design selector.

- 2026-12-27T02:58:00Z - Retain playable demo controls and the design slider, removing the preview teaser.

- 2026-12-27T03:04:48Z - Keep the design control stable across languages.

- 2026-12-27T03:11:26Z - Align the library link with the design slider.

- 2027-01-02T02:57:59Z - Document placement in the separate library demo games section.
