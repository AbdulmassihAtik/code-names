# Game library and Codenames specification

## Website structure and ownership

The home page (`/`) is a game library. Each game has its own page at
`/games/<id>/`. Codenames is playable, with five boards; boards are variants
within that game, not separate games in the library. Memory, Quiz, and
Tic-tac-toe are clearly labeled, temporary navigation placeholders.

`dist/` contains the editable, deployable source. There is no build step,
package installation, backend, or automatic directory scanning. The site
remains deployable as static assets with the existing Wrangler configuration,
including its `previews` block for `wrangler preview`.

The boundaries support independent work on different games:

```text
dist/
  index.html, library.mjs, library.css, library-strings.mjs
  catalog.mjs
  shared/
    base.css, theme.js, i18n.mjs, strings.mjs, icons.mjs
    placeholder.mjs, placeholder.css
    fonts, font license, site icon
  games/
    codenames/
      index.html, app.mjs, game.mjs, boards.mjs, style.css, strings.mjs, icons.mjs
      manifest.mjs, cover.svg
    memory/, quiz/, tic-tac-toe/
      index.html, app.mjs, manifest.mjs
scripts/
  check-site.mjs
  source-tokens.mjs, check-site.test.mjs
```

- Each game owns its code, state, translations, styles, assets, and manifest.
  A game may import its own files and shared helpers, but not another game or
  the home page's files. Game-specific CSS is loaded only by that game's page.
- `dist/shared/` owns reusable appearance, header/control styles, language
  helpers, common interface text, icons, fonts, and placeholder-page helpers.
  It must not import any game. Shared changes require coordination because
  they can affect every game.
- The library owns its presentation and copy. It imports game manifests for
  cards, without importing game logic, board data, or answer keys.
- `dist/catalog.mjs` contains only manifest imports and the ordered `games`
  array. This is the small integration point for registering games; it does
  not own their metadata. Registration and spec updates can still conflict
  and should be coordinated when agents integrate parallel work.

Module imports use quoted relative paths, including literal dynamic imports.
Computed module paths and root-absolute module imports are rejected by the
checker. Shared code/assets can reference only shared files; a game can load
only its own or shared code/assets. Navigation links are exempt from those
dependency boundaries so pages can return to the library. Manifests have no
module imports; they contain bilingual metadata and optional local artwork.

These boundaries reduce merge conflicts; they do not replace separate working
folders when agents work simultaneously.

## Language, appearance, and saved progress

The interface supports Arabic (RTL) and German (LTR). Translation values are
pairs in the form `[Arabic text, German text]`. Game text lives in that game's
`strings.mjs`, exporting a `labels` object, and catalog card text lives directly
in its manifest. Library text lives in `library-strings.mjs`; common interface
text lives in `shared/strings.mjs`.

`shared/i18n.mjs` supplies `translator(language, labels)`,
`localized(textPair, language)`, `readLanguage()`, and
`localizeDocument(language, translator)`. Local labels take precedence over
shared labels. `initPage({labels, onLanguageChange})` handles the language
button, cross-tab preference updates, and initial localization for simple pages.
Codenames keeps its own language-change handling because it must also update
the board and close stale dialogs.

The language key remains `asmaa.plus.language`. Appearance remains
`asmaa.appearance.v1`, with system, light, and dark options. Pages using
`shared/theme.js` include an `appearance` picker and theme-color meta element.
`shared/base.css` provides the common styles and appearance tokens.
The checker requires both appearance elements on pages loading `theme.js`;
the helper also tolerates their absence without throwing during initialization.

Each game has its own save-data namespace and synchronization channel.
Codenames keeps `asmaa.plus.game.v2` and its version-2 format unchanged, so
existing saves survive the file reorganization. Placeholder pages create no
game state. Root-level `?view=display` links still redirect to Codenames,
preserving their query string and hash. New player-display tabs use the game URL.

New games use `asmaa.game.<id>.v1` for their initial save namespace (and a new
version suffix when a deliberate format migration requires one). Keep the
existing Codenames key unchanged. Clearing all origin storage with
`localStorage.clear()` is forbidden; remove or reset only the game's own keys.
The checker flags direct dot, bracket, and optional-chain access to global
storage clearing. This is a mistake-prevention check, not a security sandbox.

## Adding a game

1. Choose a unique lowercase slug using letters, digits, and single hyphens
   between words. Create `dist/games/<id>/index.html`, with its scripts,
   translations, styles, and assets in the same game directory. Keep public
   game IDs stable after publication.
2. Add a game-local `manifest.mjs` with a default export. For example:

   ```js
   export default {
     id: 'memory',
     name: ['...', 'Memory'],
     category: ['...', 'Kartenspiel'],
     description: ['...', 'Findet die passenden Paare.'],
     playLabel: ['...', 'Memory spielen'],
     details: [{label: ['...', '2 Spieler'], icon: 'teams'}],
     artwork: new URL('./cover.svg', import.meta.url).href
   };
   ```

   Replace the ellipses with real Arabic text. `id`, `name`, `category`,
   `description`, and `playLabel` are required. All text values are bilingual
   pairs; they are not keys into a global translation file. `details` is
   optional; each detail needs a bilingual `label` and may have an icon name
   from `shared/icons.mjs`. `artwork` is optional and points to a game-local
   image. The library treats artwork as decorative, using the card text for
   accessibility, and shows a generic icon when artwork is absent.
   The manifest ID must match its folder and registered default export. Artwork
   must resolve to an existing image file in that game directory, with exact
   filename casing. Detail icon names must exist in the shared icon registry.
3. Import the manifest in `dist/catalog.mjs` and add it to the `games` array
   in the desired display order. The library generates `/games/<id>/` links.
   No shared translations, card markup, library styling, or renderer changes
   are needed for ordinary registrations or artwork changes.
4. Add an **All games** link to `../../`. Load common assets using paths such
   as `../../shared/base.css` and `../../shared/theme.js`, followed by the
   game's own stylesheet. Module imports resolve from the importing module,
   not from the HTML page. Match Arabic/German direction, keyboard access,
   responsive layouts, and both appearance themes.
5. Choose a separate save-data namespace for a new game; never clear another
   game's progress. Keep game metadata separate from runtime state and data.
6. Every listed game must have an existing entry page. Include unfinished
   games only when placeholders are explicitly requested, and label them
   clearly as unavailable. The current placeholders own their manifests and
   entry scripts; their scripts call `initPlaceholder(game)` from
   `shared/placeholder.mjs`. To implement one, replace its game-local files
   without changing the library or another game's code.

Library language changes update cards in place, preserving focused links.
New game-specific translations or behavior should stay in the game's directory.
Each card action has an accessible name containing its game name. Cards without
details omit the empty details list. Placeholder names and both visible and
metadata descriptions come from their manifests, without a synthetic global
`gameName` translation. Their return buttons are compact on desktop and span
the available width on narrow phones.

## Validation at the current scale

`node scripts/check-site.mjs` is a dependency-free structural check. It verifies
unique game IDs and their registered default manifests, valid detail icons and
artwork files, every exported translation pair, literal `t('key')` calls and
HTML translation references, exact local path casing, links/assets, HTML IDs
and label references, literal module and asset dependencies, the documented
ownership boundaries, required theme controls, direct global storage clearing,
and JavaScript syntax. It does not initialize game code while checking catalog
metadata. It runs from any working directory when invoked by its full path and
does not build, deploy, launch a browser, or change files.

This lightweight command plus focused manual checks fits the current static
project. No third-party test framework or CI pipeline has been added. The
checker uses a small lexer for supported literal JavaScript references rather
than claiming to understand all possible runtime behavior. Computed translation
keys, dynamically constructed asset paths, visual layout, and gameplay still
need focused verification.

`node --test scripts/check-site.test.mjs` uses Node's built-in runner to check
the review findings against temporary copies, plus theme and placeholder
behavior. Run it when changing the checker or these shared helpers. The
regression fixtures deliberately contain invalid references, incomplete
translations, unsafe dependencies, and incorrect casing; the normal site
must pass and those invalid variants must fail. The checker still reports
the first failure, which is sufficient at the current scale.

[AGENTS.md](AGENTS.md) records when agents should run the checker and how to
suggest useful additions to the repository's working instructions.

From the repository root, serve the site with
`py -m http.server 8000 --bind 127.0.0.1 --directory dist` and open
`http://localhost:8000/`. Starting this relative-path command from another
folder can cause 404s; use the full path to `dist` in that case.

The manual acceptance checks are:

- Follow every library link, refresh each game directly, and return using
  **All games**. Check cards stay in catalog order and missing artwork uses
  the generic icon.
- Switch languages on the home page and game pages. Confirm saved language,
  RTL/LTR direction, and updates between open tabs.
- Check desktop/mobile layouts, keyboard navigation, and light/dark/system
  appearance. Language switching must preserve focus and game progress.
- Confirm Codenames progress and its player-display synchronization survive
  updates. Check old `/?view=display` and `/index.html?view=display` links.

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

| Path within dist | Responsibility |
|---|---|
| index.html, library.css, library.mjs, library-strings.mjs | Library presentation, reusable card template, metadata rendering, and library text |
| catalog.mjs | Manifest registration and display order |
| shared/base.css, shared/theme.js | Common styling, appearance controls, and preferences |
| shared/i18n.mjs, shared/strings.mjs | Language helpers and shared interface text |
| shared/icons.mjs, shared fonts and icon | Reusable visual assets |
| shared/placeholder.mjs, shared/placeholder.css | Reusable navigation-placeholder presentation |
| games/<id>/manifest.mjs | Game-owned bilingual card metadata and optional artwork |
| games/<id>/index.html, games/<id>/app.mjs | That game's entry page and behavior |
| games/codenames/game.mjs | Action validation, scoring, turns, undo, reset, and save restoration |
| games/codenames/boards.mjs | Bilingual board definitions, positions, and tile roles |
| games/codenames/style.css, games/codenames/strings.mjs, games/codenames/icons.mjs, games/codenames/cover.svg | Game-specific styling, text, icons, and catalog artwork |

## Release checks

1. Load boards 1–5. Verify the table counts and match the board numbers and colors against the game-night answer key.
2. Cancel a reveal, confirm it, undo it, then refresh. Check the tile and score after each step.
3. Switch languages mid-game. Check interface direction, tile positions, scores, and Western digits (0–9). Inspect long German words on the 8×8 board on a phone and a widescreen display in both themes.
4. Open the display in the same browser profile. Confirm a reveal in the host tab. Check that the display updates and has no host controls.
5. Exercise a trap with multiple affected teams, a tied finish, board switching, and a single-board reset.

## Future acceptance criteria

A friend can host an independent match using the Cloudflare URL while the owner's computer is off. Later, for shared rooms, a phone can host while a separate laptop spectates. Reloading either device restores the same room. Duplicate submissions have a single effect, spectators cannot reveal tiles, and spectator responses contain no unrevealed roles.

## Change history

- 2026-12-11T20:35:08Z - Isolated game files and bilingual manifests, separated
  shared helpers and library presentation, documented the small catalog
  integration point, and added a dependency-free structural check. Added
  AGENTS.md with the spec-review and timestamp convention.

- 2026-12-11T20:51:46Z - Added agent instructions for relevant pre-commit
  structural checks, focused manual verification, and suggestions for useful
  recurring workflow guidance. Documentation-only edits do not require a rerun.

- 2026-12-11T21:29:03Z - Applied the agreed review fixes: strengthened literal
  dependency, translation, manifest, storage and exact-case checks; added
  focused Node regression cases; guarded theme initialization; improved
  placeholder layout, descriptions and card accessibility; documented the
  new-game save namespace and preservation of both spec-history branches.
