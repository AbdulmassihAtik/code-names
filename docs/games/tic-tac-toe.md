# Tic-tac-toe specification

Code: [dist/games/tic-tac-toe/](../../dist/games/tic-tac-toe/). Public page:
`/games/tic-tac-toe/`. Shared contracts: [global specification](../../SPEC.md).

## Current status

A temporary navigation placeholder, not a playable game. No gameplay rules or
future game design have been approved yet.

Its game-owned `manifest.mjs` supplies the bilingual name, description,
category, and card action. `index.html` and `app.mjs` use the shared placeholder
helper, language preference, and appearance controls. The page has an
**All games** link and creates no game state or saves.

The manifest's bilingual `preview` teaser marks the library card as coming soon.
The placeholder shares the library design slider without creating a game save.

## Acceptance checks

- The library card opens this game's URL, which also loads directly.
- The page clearly identifies itself as a placeholder.
- Arabic/German switching updates its name and description.
- **All games** returns to the library without changing another game's saves.

## Change history

- 2026-12-11T21:48:39Z - Created a minimal game-owned specification for the existing
  navigation placeholder; no gameplay or website behavior changed.

- 2026-12-12T23:27:06Z - Added library preview metadata and the shared design selector.
