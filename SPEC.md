# Game library and Codenames specification

## Website structure

The home page (`/`) is a game library. Each game has its own page at
`/games/<id>/`. Codenames is playable, with five boards; boards are variants
within that game, not separate games in the library. Memory, Quiz, and
Tic-tac-toe are temporary, clearly labeled placeholder pages requested for
testing catalog entries, navigation, direct loading, and return links.

`dist/` contains the editable, deployable source. There is no build step,
package installation, backend, or automatic directory scanning. The landing
page reads `dist/catalog.mjs` and renders one card per entry, in array order.
Registering another game in this catalog makes it appear automatically; simply
creating a game folder does not. Every listed game must have an existing page.

The interface supports Arabic (RTL) and German (LTR). Shared page text lives in
`dist/strings.mjs`; each key contains `[Arabic text, German text]`. Language
uses the existing `asmaa.plus.language` local-storage preference. Appearance
uses `asmaa.appearance.v1` and supports system, light, and dark through
`dist/theme.js` and `dist/style.css`.

## Adding a game

1. Choose a unique, stable lowercase slug, such as `memory`, using letters,
   digits, and single hyphens between words. Create
   `dist/games/<id>/index.html` and the game's own scripts/styles/assets.
   Keep game-specific files within that directory for new games. Codenames
   retains its existing shared-root modules to preserve the established game.
2. Add Arabic and German strings to `dist/strings.mjs` for the game's name,
   category, description, play-link label, and any detail labels. Use distinct
   keys for new games, such as `memoryName`. Game-specific interface text can
   live alongside that game's code.
3. Add an entry to the exported `games` array in `dist/catalog.mjs`. The link
   is generated from `id`; no home-page card markup or renderer edits are
   needed. For example, after creating the page and its translation keys:

   ```js
   {
     id: 'memory',
     name: 'memoryName',
     category: 'memoryCategory',
     description: 'memoryDescription',
     playLabel: 'memoryPlay',
     details: [{label: 'memoryPlayers', icon: 'teams'}]
   }
   ```

   `id`, `name`, `category`, `description`, and `playLabel` are required.
   All text fields except `id` reference keys in `strings.mjs`, rather than
   literal text. `details` is optional; each detail needs a translation key
   in `label` and may have an icon name from `icons.mjs`.
4. Artwork is optional. The renderer shows a generic grid icon by default.
   For custom artwork, add a decorative `<template id="art-<name>">` to
   `dist/index.html` and set `artwork: '<name>'` on the catalog entry.
   Artwork sits inside an `aria-hidden` container; the card's text provides
   its accessible name and description. Codenames uses `art-codenames`.
5. Add an **All games** link to `../../` in the game's header. Resolve shared
   assets from a game's page using `../../style.css`, `../../theme.js`, etc.
   Module imports resolve relative to the importing module, not the HTML.
   When reusing `theme.js`, include the `appearance` picker and theme-color
   meta element as on the existing pages. Match Arabic/German direction,
   keyboard access, responsive layout, and both appearance themes.
6. Give each new game a separate storage namespace; never clear another
   game's saves or use another game's synchronization channel. Codenames
   keeps `asmaa.plus.game.v2` so existing progress survives navigation.
7. Run the library release checks below and the checks relevant to the new
   game. Add unfinished games only when placeholders are explicitly requested.
   Use the `placeholder` category, `placeholderDescription`, and
   `openPlaceholder` action label to distinguish navigation demos from
   playable games. Keep their pages empty apart from the name, placeholder
   notice, language/theme controls, and an **All games** return link.
   `dist/placeholder.mjs` handles localization without creating game state.

The landing page renders cards before localizing their text. Language changes
update existing cards in place. Do not initialize a game's state or load its
board/answer data merely to show its library card. Keep root-level
`?view=display` links redirecting to Codenames, preserving their query and hash;
the game itself opens new display tabs at its own URL.

## Library release checks

From the repository root, run
`py -m http.server 8000 --bind 127.0.0.1 --directory dist` and open
`http://localhost:8000/`. Starting this relative-path command from another
folder can produce 404s; use the full path to `dist` in that case.

- Confirm every catalog entry has a unique ID, an existing game page, and
  valid translation keys in both languages. Cards must follow catalog order.
- Confirm a newly registered game appears without editing the card renderer
  or duplicating home-page card HTML. A game with no artwork must receive the
  generic icon, and a game without details must still render and launch.
- Follow each play link, refresh its game page directly, and return using
  **All games**. Check scripts, styles, fonts, and icons for missing paths.
- Switch languages on the home page and in the game. Confirm the saved
  preference, RTL/LTR direction, and updates between open tabs.
- Check desktop/mobile layouts, keyboard navigation, and light/dark/system
  appearance. Language switching must preserve focus and game progress.
- Confirm Codenames progress and its player-display synchronization survive
  the move. Check old `/?view=display` and `/index.html?view=display` links.

## Codenames: people and play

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

## Code map

| File in dist | Responsibility |
|---|---|
| index.html, library.css, library.mjs | Library shell, reusable card/artwork templates, styling, catalog rendering, and localization |
| catalog.mjs | Ordered catalog of playable games and their translation keys |
| placeholder.mjs, games/{memory,quiz,tic-tac-toe}/index.html | Temporary navigation demos, with shared localization and no gameplay or saved state |
| games/codenames/index.html | Codenames game page and return link to the library |
| style.css | Shared appearance, header, and responsive Codenames board styles |
| app.mjs | Inputs, confirmation, UI rendering, display mode, and persistence |
| game.mjs | Action validation, scoring, turns, undo, reset, and save restoration |
| boards.mjs | Board definitions, bilingual words, positions, and tile roles |
| strings.mjs | Arabic and German interface text |
| theme.js, icons.mjs | Theme initialization and interface icons |

## Release checks

1. Load boards 1–5. Verify the table counts and match the board numbers and colors against the game-night answer key.
2. Cancel a reveal, confirm it, undo it, then refresh. Check the tile and score after each step.
3. Switch languages mid-game. Check interface direction, tile positions, scores, and Western digits (0–9). Inspect long German words on the 8×8 board on a phone and a widescreen display in both themes.
4. Open the display in the same browser profile. Confirm a reveal in the host tab. Check that the display updates and has no host controls.
5. Exercise a trap with multiple affected teams, a tied finish, board switching, and a single-board reset.

## Future acceptance criteria

A friend can host an independent match using the Cloudflare URL while the owner's computer is off. Later, for shared rooms, a phone can host while a separate laptop spectates. Reloading either device restores the same room. Duplicate submissions have a single effect, spectators cannot reveal tiles, and spectator responses contain no unrevealed roles.
