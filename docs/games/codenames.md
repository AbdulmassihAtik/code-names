# Codenames specification

Code: [dist/games/codenames/](../../dist/games/codenames/). Public page:
`/games/codenames/`. Status: playable.

[The global specification](../../SPEC.md) owns shared website contracts.
This document owns Codenames behavior and design. Boards are variants within
this game, rather than separate library registrations.

## People and play

About 20 people split into four teams. Each team uses a clue to associate multiple words on the same board. The host resolves guesses and reveals tiles. The projector displays the shared board. Leaders use the solved bilingual key. Team discussion and clue collection happen outside the app.

## Boards

| Board | Grid | Tiles for each team | Neutral | Traps | Turn limit |
|---|---|---|---|---|---|
| 1–3, each | 6×6 | 7 | 7 | 1 | 10 |
| 4 | 7×7 | 9 | 12 | 1 | 12 |
| 5 | 8×8 | 12 | 15 | 1 | 14 |

Roles in boards.mjs are R (Falcons), B (Wolves), G (Tigers), Y (Bears), N (neutral) and X (trap). Each card has one underlying position and role, with Arabic and German words. Its number starts at 1 in the top-right and advances across each row. Boards 4 and 5 offer harder associations. A leader PDF uses one 16:9 page per board, both languages per tile, and matching positions and roles.

## Rules and state

- Hidden tiles start with a neutral appearance. Selecting a tile asks for confirmation. Cancel preserves the board. A confirmed reveal scores for the team that owns the tile, regardless of who guessed it. Revealing the same tile twice cannot award another point.
- Neutral tiles score zero. After a trap, the host identifies all teams that reached it. Each affected team is limited to one guess next turn. The host resolves guesses and applies this limit in play.
- At turn end, finish if a team reached the target or the turn limit was reached. Highest score wins and equal highest scores share the win.
- Each board has its own action history. Undo removes the latest action on the active board. Reset clears that board. Switching boards preserves the others.
- The browser stores game progress locally and synchronizes the admin and display tabs in the same browser profile and origin. Another device or hostname has independent progress.
- The current static build delivers the role data to the browser. Display mode is for projection in a trusted game. Server-enforced secrecy and synchronized devices belong to the shared-room milestone.

## Language, saved progress, and compatibility

The game supports Arabic and German using its own labels plus shared language
helpers. A language change updates board text and direction and closes stale
dialogs. Card coordinates stay fixed between languages. The shared appearance
preference applies to the host and player-display pages.

The save key is `asmaa.plus.game.v2`, with the existing version-2 format and
revision tracking. Its BroadcastChannel and navigator.locks namespace uses
that same key. The language key is the shared `asmaa.plus.language` preference.
Keep these published keys and the format unchanged when moving code.

The host opens a player-display window at the game's URL with `?view=display`.
The global routing contract preserves older root-level display links. In the
same browser profile and origin, host and display synchronize through storage
and BroadcastChannel; the display cannot perform host actions and hides the
**All games** host link. On both views, the header logo and name form one
link back to the game library.

## Game code map

| File in dist/games/codenames | Responsibility |
|---|---|
| index.html | Board, host controls, scores, dialogs, display controls, and return link |
| app.mjs | Input handling, rendering, confirmation dialogs, language updates, local persistence, and display synchronization |
| game.mjs | Action validation, scoring, turns, undo, reset, and save restoration |
| boards.mjs | Bilingual word lists, card positions, team roles, targets, and turn limits |
| strings.mjs | Game interface text with a translator using shared-label fallback |
| style.css | Game-specific board, score, dialog, and responsive styling |
| icons.mjs | Game-owned team and role icons extending the shared icon renderer |
| manifest.mjs, cover.svg | Library card metadata and decorative artwork |

## Acceptance checks

1. Load boards 1–5. Verify the table counts and match the board numbers and colors against the game-night answer key.
2. Cancel a reveal, confirm it, undo it, then refresh. Check the tile and score after each step.
3. Switch languages mid-game. Check interface direction, tile positions, scores, and Western digits (0–9). Inspect long German words on the 8×8 board on a phone and a widescreen display in both themes.
4. Open the display in the same browser profile. Confirm a reveal in the host tab. Check that the display updates and has no host controls.
5. Exercise a trap with multiple affected teams, a tied finish, board switching, and a single-board reset.

6. Verify existing version-2 progress survives an update and navigation to the
   library and back. Check `/?view=display` and `/index.html?view=display`
   still reach the player display with query parameters and hash preserved.

## Layout and controls

Studio puts scores and round actions on the right on wide screens; Arcade puts
those panels on the left. Index places scores above the board and round actions
below. Narrow screens stack the panels and provide links between the board and
round controls. Board tabs show dimensions. The board title sits at the left
edge with an 8px inset and no size or round line above it. Changing language keeps the board,
tabs and scores in the same order. Score and round heading icons stay on the
right while the heading text follows the language. The player display follows the saved design
without showing the host slider. Switching designs never changes match state.

## Planned behavior

A friend can host an independent match using the Cloudflare URL while the owner's computer is off. Later, for shared rooms, a phone can host while a separate laptop spectates. Reloading either device restores the same room. Duplicate submissions have a single effect, spectators cannot reveal tiles, and spectator responses contain no unrevealed roles.

## Change history

- 2026-12-11T21:48:39Z - Extracted the existing Codenames specification from the global
  SPEC.md without changing gameplay. Added its code map and documented the
  existing save/display compatibility contracts. Earlier shared history
  remains in the global specification.

- 2026-12-12T23:27:06Z - Documented host layouts, stable board controls and mobile round navigation.

- 2026-12-27T00:45:29Z - Fixed score and round heading icon placement across languages.

- 2026-12-27T00:52:09Z - Removed the board subtitle and aligned both titles to the left.

- 2026-12-27T00:53:41Z - Linked the header logo and name to the library.

- 2026-12-27T02:50:13Z - Stabilized tablet navigation and separated the design slider from board tabs.
