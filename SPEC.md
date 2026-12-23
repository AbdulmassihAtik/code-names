# Game library specification

## Website structure and ownership

The home page (`/`) lists registered games. Each game has its own page at
`/games/<id>/`. This specification owns shared website behavior, architecture,
conventions, and the game directory. Each game specification owns its rules,
current and planned behavior, state format, design decisions, acceptance
checks, and change history.

## Game directory

| Game | Code | Game specification |
|---|---|---|
| Codenames | [dist/games/codenames/](dist/games/codenames/) | [docs/games/codenames.md](docs/games/codenames.md) |
| The Floor | [dist/games/the-floor/](dist/games/the-floor/) | [docs/games/the-floor.md](docs/games/the-floor.md) |
| Memory | [dist/games/memory/](dist/games/memory/) | [docs/games/memory.md](docs/games/memory.md) |
| Quiz | [dist/games/quiz/](dist/games/quiz/) | [docs/games/quiz.md](docs/games/quiz.md) |
| Tic-tac-toe | [dist/games/tic-tac-toe/](dist/games/tic-tac-toe/) | [docs/games/tic-tac-toe.md](docs/games/tic-tac-toe.md) |

## Shared architecture

`dist/` contains editable static frontend source without a frontend build step
or automatic directory scanning. `worker/index.mjs` routes the optional
`/api/the-floor/*` room service and falls back to the `ASSETS` binding for site
files. Wrangler supplies the full local and deployed runtime; its `previews`
block remains. Static hosting still supports local games, but not remote rooms.

The boundaries support independent work on different games:

```text
dist/
  index.html, library.mjs, library.css, library-strings.mjs
  catalog.mjs
  shared/
    base.css, theme.js, i18n.mjs, strings.mjs, icons.mjs
    placeholder.mjs, placeholder.css
    fonts, font license, site icon
  games/<id>/
    index.html, manifest.mjs
    game-owned scripts, styles, translations, and assets
docs/games/
  <id>.md
scripts/
  check-site.mjs
  source-tokens.mjs, check-site.test.mjs
  the-floor.test.mjs, the-floor-room.test.mjs
worker/
  index.mjs, floor-room.mjs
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

## Optional remote rooms

The Worker owns server routing; individual game frontends do not implement
access control. `/api/the-floor/rooms` creates a room, and a room-specific path
reads or commands one. These API paths run the Worker before static assets via
`assets.run_worker_first`. Other games and their saves remain independent.
The `FLOOR_ROOMS` Durable Object binding and `floor-rooms-v1` SQLite migration
provide persistent, serialized game state. Because Cloudflare Worker Previews do
not inherit top-level Durable Object bindings, `wrangler.jsonc` also declares
`FLOOR_ROOMS` under `previews.durable_objects.bindings` so branch previews get
their own isolated room storage. Rooms expire after 24 hours and are
deleted by an alarm. The Floor specification owns protocol and game rules.

Room creation returns separate unguessable room and controller capabilities.
Presentation links grant read access; state-changing commands require the
controller capability (in an Authorization header for HTTP POST or in the
message payload for WebSocket commands, never in the URL). POST requests and
WebSocket upgrades require an exact same-origin Origin header. Rooms use
Durable Object Hibernation WebSockets with edge auto-response heartbeats to push
updates without continuous polling. API responses are never cached, request and
WebSocket message bodies are bounded, and clients cannot replace authoritative
state. This is a demo capability model, not site-wide authentication, player
accounts, or hidden answer protection. There is no public room index or room
search.

Run `npx wrangler dev` for room development and `npx wrangler deploy --dry-run`
to validate bindings and bundle changes. Test independent browser profiles to
exercise server synchronization; same-profile tabs can accidentally pass via
local storage. Cloudflare deployment must include the Worker, Durable Object
binding and migration, rather than only uploading `dist/`.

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
Games with additional language-change effects can use the lower-level helpers
and handle their own rendering or dialog lifecycle.

The language key remains `asmaa.plus.language`. Appearance remains
`asmaa.appearance.v1`, with system, light, and dark options. Pages using
`shared/theme.js` include an `appearance` picker and theme-color meta element.
`shared/base.css` provides the common styles and appearance tokens.
The checker requires both appearance elements on pages loading `theme.js`;
the helper also tolerates their absence without throwing during initialization.

Each game has its own save-data namespace and synchronization channel,
documented in that game's specification. Preserve published save keys and
formats when reorganizing files; migrations require an explicit design.
Shared placeholder helpers create no game state.

The platform preserves the legacy root-level `?view=display` route by
redirecting it to `/games/codenames/`, keeping the query string and hash.
Game-specific display behavior belongs in the linked game specification.

New games use `asmaa.game.<id>.v1` for their initial save namespace (and a new
version suffix when a deliberate format migration requires one). Existing
published keys remain unchanged unless their game specification defines a
migration. Clearing all origin storage with
`localStorage.clear()` is forbidden; remove or reset only the game's own keys.
The checker flags direct dot, bracket, and optional-chain access to global
storage clearing. This is a mistake-prevention check, not a security sandbox.

## Adding a game

1. Choose a unique lowercase slug using letters, digits, and single hyphens
   between words. Create `dist/games/<id>/index.html`, with its scripts,
   translations, styles, and assets in the same game directory. Keep public
   game IDs stable after publication. Create `docs/games/<id>.md` outside
   `dist/` and link the code and spec in the game directory above. Keep
   placeholder specs minimal; grow them when that game is implemented.
2. Add a game-local `manifest.mjs` with a default export. For example:

   ```js
   export default {
     id: 'example-game',
     name: ['...', 'Example game'],
     category: ['...', 'Spielkategorie'],
     description: ['...', 'Beschreibung des Spiels.'],
     playLabel: ['...', 'Example game spielen'],
     details: [{label: ['...', 'Zusatzinformation'], icon: 'teams'}],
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

[AGENTS.md](AGENTS.md) records the working instructions. Game-only changes
update only the affected game specification and its history. Shared behavior,
architecture, conventions, or registrations update this global specification.
When both scopes change, update both documents. Documentation stays outside
`dist/` so it is not deployed with the website.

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
- Check the acceptance criteria in each affected game's specification for
  progress, gameplay, and display behavior. Verify shared routing compatibility
  when navigation changes.

## Shared code map

| Path | Responsibility |
|---|---|
| dist/index.html, dist/library.css, dist/library.mjs, dist/library-strings.mjs | Library presentation, reusable card template, metadata rendering, and library text |
| dist/catalog.mjs | Manifest registration and display order |
| worker/index.mjs, wrangler.jsonc | Room API routing, assets binding, and Cloudflare runtime configuration |
| worker/floor-room.mjs | The Floor room persistence, controller authorization, and authoritative commands |
| dist/shared/base.css, dist/shared/theme.js | Common styling, appearance controls, and preferences |
| dist/shared/i18n.mjs, dist/shared/strings.mjs | Language helpers and shared interface text |
| dist/shared/icons.mjs, shared fonts and icon | Reusable visual assets |
| dist/shared/placeholder.mjs, dist/shared/placeholder.css | Reusable navigation-placeholder presentation |
| dist/games/<id>/ | Game implementation; see its specification in the game directory |
| docs/games/<id>.md | Game-owned specification and change history |
| scripts/check-site.mjs, scripts/source-tokens.mjs, scripts/check-site.test.mjs | Structural validation and focused regression cases |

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

- 2026-12-11T21:48:39Z - Split game-specific rules, state, code maps, acceptance checks,
  and planned behavior into docs/games/. Added the game directory and scoped
  agent documentation updates so game-only work does not edit shared history.

- 2026-12-12T17:41:25Z - Registered The Floor as a playable picture-duel demo
  with game-owned controller and presentation pages, local flag artwork, and
  Arabic/German metadata.

- 2026-12-12T18:02:24Z - Added the optional Cloudflare room runtime, SQLite
  Durable Object binding/migration, controller capabilities, and independent
  browser-profile verification for cross-device The Floor presentation.

- 2026-12-23T13:27:36Z - Bound `FLOOR_ROOMS` under `previews.durable_objects`
  in `wrangler.jsonc` so Cloudflare Worker preview deployments expose the
  Durable Object binding instead of returning 503 on room creation.

- 2026-12-23T14:28:08Z - Added same-origin WebSocket upgrades and Durable Object
  Hibernation WebSocket room broadcasts with auto-response heartbeats to replace
  continuous room polling.

- 2026-12-23T14:41:46Z - Added Durable Object instance-local room caching,
  no-op command write/broadcast skipping, out-of-lock HTTP body parsing, and
  guarded WebSocket sends.
