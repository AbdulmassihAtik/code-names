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

`dist/` contains editable static frontend source. There is no frontend build
step or automatic directory scanning. `worker/index.mjs` is the Cloudflare
backend that checks access before serving assets through its `ASSETS` binding.
Wrangler is required for full local runtime testing and deployment; the existing
`previews` block binds LOGIN_RATE_LIMITER with the same policy in a separate
namespace. Each preview also needs valid SITE_PIN and SESSION_SECRET runtime
secrets. Only previews enable ACCESS_DIAGNOSTICS to name missing or invalid
settings on 503 responses without disclosing secret values. Direct static hosting bypasses access control and is
only suitable for local game/visual development.

The boundaries support independent work on different games:

```text
dist/
  index.html, library.mjs, library.css, library-strings.mjs
  catalog.mjs
  access/
    index.html, access.css, access.mjs, strings.mjs
  shared/
    base.css, theme.js, design.mjs, i18n.mjs, strings.mjs, icons.mjs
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
  access.test.mjs, the-floor.test.mjs, the-floor-room.test.mjs
worker/
  index.mjs, spy.mjs, floor-room.mjs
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
The `FLOOR_ROOMS` Durable Object binding and `game-rooms-v1` SQLite migration
provide persistent, serialized game state. Keep the existing production
`spy-boards-v1` migration first and append the room migration. The existing Floor
preview reached the same combined tag by adding SpyBoard to its earlier
floor-rooms-v1 deployment. Never reuse that earlier tag for the combined
schema. Because Cloudflare Worker Previews do
not inherit top-level Durable Object bindings, `wrangler.jsonc` also declares
`FLOOR_ROOMS` under `previews.durable_objects.bindings` so branch previews get
their own isolated room storage. Rooms expire after 24 hours and are
deleted by an alarm. The Floor specification owns protocol and game rules.

All room HTTP requests and WebSocket upgrades require a valid site session.
Anonymous room requests return HTTP 401 before reaching the Durable Object.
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

## Site access

All pages, game data and assets are protected centrally by the Worker, with
`assets.run_worker_first: true`. Games require no authentication edits; future
game URLs are protected by default. Only `/access/`, its canonical HTML alias,
and the exact login CSS/JS, language/theme helpers, icon and font dependencies
are public. Other shared modules remain protected. `/access` redirects to the
canonical login page. Anonymous page and asset GET/HEAD requests redirect to login with a
same-site return path, preserving queries. The enhanced login flow preserves
the browser's fragment, including legacy display links.

The login interface supports Arabic/German, RTL/LTR, shared appearance
preferences, password masking, a numeric keyboard, accessible labels and inline
error feedback. POST `/auth/login` checks `SITE_PIN` (6–12 ASCII digits) and
returns a signed, seven-day `__Host-site-access` cookie with `HttpOnly`, `Secure`,
`SameSite=Lax`, and `Path=/`. JavaScript requests receive a JSON destination;
native form submissions receive a redirect. Native form failures display a
bilingual HTML message and retry link; enhanced submissions receive JSON.
Return URLs are checked after URL normalization to reject protocol-relative
destinations and authentication loops. Incorrect PINs return 401, rate
limits return 429 with Retry-After, and unavailable configuration returns 503.
Only previews enable `ACCESS_DIAGNOSTICS` to list missing or invalid setting
names on that response. Secret values are never included.
PINs are never sent in URLs or included in frontend code. POST `/auth/logout`
clears the cookie and redirects to login; the library header supplies the action.
Both auth endpoints require an exact same-origin Origin header and reject GET.

The Worker gates GET and POST at `/api/codenames/spy` and GET at
`/api/codenames/player`. Both require a valid access cookie or return 401.
Publishing requires a same-origin request and a random host token. The
Worker derives separate spy and player IDs from the token. It stores a
second snapshot under a player-specific Durable Object name with bilingual
words, revealed roles only, team names, size, revision and optional timer.
Both APIs exchange the remaining whole milliseconds and a running flag.
The Worker tracks elapsed time between updates so joining clients do not
need synchronized device clocks. The player snapshot omits the
board index, seed and configuration. Custom snapshots use the board generator's
validation, including a supported bank edition (or no edition for legacy games),
a trimmed seed and enough room for extra words if the optional boolean
`sequential` is enabled. Optional team names are limited to active colors and 20 UTF-16 units per name. Snapshots expire
at the same deadline, 12 hours after the first spy publication. The player
snapshot uses the revision accepted by the spy object, including on stale
retries. Durable Object alarms remove expired snapshots. Static hosting
cannot synchronize either link.

Cookies use Web Crypto HMAC-SHA-256 and server-checked expiry. The issuing-clock
upper bound allows 60 seconds of skew without extending the signed expiry.
The signature is
bound to the configured PIN, so rotating either `SITE_PIN` or `SESSION_SECRET`
invalidates existing sessions. `SESSION_SECRET` must be at least 32 characters;
use 32 cryptographically random bytes encoded as hex. No production secrets or
defaults are committed. Local `.dev.vars` is ignored; production uses Cloudflare
secrets, and Worker Previews require their own `SITE_PIN` and `SESSION_SECRET`
configured on the Preview base config (or per preview) because previews do not
inherit production secrets. Missing secrets, bindings, or infrastructure
failures fail closed.

Login bodies are limited to 1 KiB. Cloudflare's rate-limit binding allows five
attempts per IPv4 address or canonical IPv6 /64 network per 60 seconds;
these are approximate per-location limits, not
global lockout or botnet protection. Prefer a random 12-digit PIN. The shared
PIN is suitable for casual private access, not individual identity or sensitive
account data. Anyone knowing it can share it. Stateless logout deletes the
browser cookie; a copied cookie remains usable until expiry or secret rotation.

Responses use private/no-store caching, nosniff, same-origin referrers,
frame denial, and a policy blocking external form actions, objects and base
overrides. The login page additionally restricts resource loads to this origin.
HTTPS responses enable HSTS; non-local HTTP requests redirect to HTTPS.
Protected material already downloaded, public GitHub source, and independent
static deployments are outside this gate's protection. Do not publish a second
ungated copy of `dist/`.

Access validation includes Node regression tests for cookie tampering/expiry,
secret rotation, direct asset access, origin checks, return destinations,
throttling, fail-closed behavior, and mandatory Worker-first configuration.
Use the local Wrangler runtime to verify actual routing, cookies, login/logout
and bilingual responsive layout; the static server cannot validate security.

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

Layout direction and reading direction are separate. Navigation, catalog order,
artwork and controls stay in place when switching languages. Text follows the
language's direction, including inside direction-stable layout containers.

Protected pages use `shared/design.mjs` with a localized three-stop range input.
Studio (default) features full games above compact previews and a separate demo
games section, Arcade uses equal tiles,
and Index uses compact rows. The design key `asmaa.plus.design` stores `studio`,
`arcade` or `index` independently of appearance and game saves. Changes sync across
tabs and still work in memory when storage is unavailable. Protected pages opt
into pre-paint restoration with `data-design="studio"` on the root element.
The browser theme color follows the selected header. A manifest's optional
bilingual `preview` teaser marks an unplayable entry; library actions then say
Preview instead of Play. Remove it when the game becomes playable.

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
   pairs; they are not keys into a global translation file. `demo` is an
   optional boolean (`demo: true` marks a playable demo). `details` is
   optional; each detail needs a bilingual `label` and may have an icon name
   from `shared/icons.mjs`. `artwork` is optional and points to a game-local
   image. The library treats artwork as decorative, using the card text for
   accessibility, and shows a generic icon when artwork is absent.
   The manifest ID must match its folder and registered default export. Artwork
   must resolve to an existing image file in that game directory, with exact
   filename casing. Detail icon names must exist in the shared icon registry.
3. Import the manifest in `dist/catalog.mjs` and add it to the `games` array
   in the desired display order. The library generates `/games/<id>/` links,
   marks manifests with `demo: true` using the shared bilingual demo badge
   (`.demo-badge` / `demoBadge`) and dashed card styling, and automatically
   renders demo games in a separate **Demo games** section below the main games
   list (preserving catalog order within main games and within demo games, and
   hiding the demo section when no demos are registered). No shared
   translations, card markup, library styling, or renderer changes are needed
   for ordinary registrations or artwork changes.
4. Add an **All games** link to `../../`. Load common assets using paths such
   as `../../shared/base.css` and `../../shared/theme.js`, followed by the
   game's own stylesheet. Module imports resolve from the importing module,
   not from the HTML page. Match Arabic/German direction, keyboard access,
   responsive layouts, and both appearance themes.
5. Choose a separate save-data namespace for a new game; never clear another
   game's progress. Keep game metadata separate from runtime state and data.
6. Every listed game must have an existing entry page. Include unfinished
   games only when placeholders or demos are explicitly requested, and label
   them clearly. Placeholder pages may call `initPlaceholder(game)` from
   `shared/placeholder.mjs`. Playable demos set `demo: true` in their manifest
   and display the shared demo badge on their game page as well as in the
   library. To replace a placeholder or demo with a full game, update its
   game-local files and remove `demo: true` from its manifest without changing
   the library or another game's code.

Library language changes update cards in place, preserving focused links.
New game-specific translations or behavior should stay in the game's directory.
Each card action has an accessible name containing its game name. Cards without
details omit the empty details list. Placeholder names and both visible and
metadata descriptions come from their manifests, without a synthetic global
`gameName` translation. Their return buttons are compact on desktop and span
the available width on narrow phones.

## Validation at the current scale

`node scripts/check-site.mjs` is a dependency-free structural check. It verifies
unique game IDs and their registered default manifests, optional boolean `demo`
flags, bilingual preview teasers, valid detail icons and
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
  **All games**. Check main games appear in the primary list and `demo: true`
  games appear in their own demo games section below it (preserving catalog
  order within each group), demo cards and demo pages show the demo badge, and
  missing artwork uses the generic icon.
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
| worker/spy.mjs | Authenticated Codenames spy and player snapshots via the SPY_BOARDS SQLite Durable Object binding in production and previews |
| worker/floor-room.mjs | The Floor room persistence, controller authorization, and authoritative commands |
| worker/index.mjs, wrangler.jsonc | Room routing, central access gate, signed sessions, rate-limit and asset bindings |
| dist/access/ | Public bilingual PIN page and its interface assets |
| scripts/access.test.mjs | Access-control and deployment configuration regression tests |
| dist/shared/base.css, dist/shared/theme.js, dist/shared/design.mjs | Common styling, appearance and design controls, and preferences |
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

- 2026-12-12T15:13:04Z - Added central Worker PIN access for all pages/assets,
  signed expiring sessions, login/logout, throttling and fail-closed handling;
  documented secret setup, security limits, verification and agent conventions.

- 2026-12-12T15:21:13Z - Addressed independent review: reject normalized external
  redirects, group IPv6 attempt budgets, tolerate issuing-clock skew, provide
  native form error pages, preserve return fragments, and isolate login imports.

- 2026-12-12T17:41:25Z - Registered The Floor as a playable picture-duel demo
  with game-owned controller and presentation pages, local flag artwork, and
  Arabic/German metadata.

- 2026-12-12T18:02:24Z - Added the optional Cloudflare room runtime, SQLite
  Durable Object binding/migration, controller capabilities, and independent
  browser-profile verification for cross-device The Floor presentation.

- 2026-12-12T19:13:52Z - Added optional boolean `demo` manifest flag, shared
  bilingual `.demo-badge` / `demoBadge` indicator, demo card styling, automatic
  bottom-of-list ordering for demo games in the library, and checker validation
  for `demo`.

- 2026-12-12T23:27:06Z - Added three synchronized library designs, preview cards and stable bilingual navigation.

- 2026-12-12T23:53:27Z - Configured and tested the separate preview login rate limiter.

- 2026-12-23T13:27:36Z - Bound `FLOOR_ROOMS` under `previews.durable_objects`
  in `wrangler.jsonc` so Cloudflare Worker preview deployments expose the
  Durable Object binding instead of returning 503 on room creation.

- 2026-12-23T14:28:08Z - Added same-origin WebSocket upgrades and Durable Object
  Hibernation WebSocket room broadcasts with auto-response heartbeats to replace
  continuous room polling.

- 2026-12-23T14:41:46Z - Added Durable Object instance-local room caching,
  no-op command write/broadcast skipping, out-of-lock HTTP body parsing, and
  guarded WebSocket sends.

- 2026-12-25T16:13:00Z - Added `LOGIN_RATE_LIMITER` to `previews.ratelimits`
  with a separate namespace in `wrangler.jsonc`, verified it in
  `scripts/access.test.mjs`, and documented separate Preview secret setup.

- 2026-12-25T16:58:40Z - Added preview-only access configuration diagnostics.

- 2026-12-25T17:27:44Z - Bound the preview login rate limiter and added preview-only configuration diagnostics.

- 2026-12-25T17:51:58Z - Added authenticated Codenames spy snapshots and separate preview and production Durable Object bindings.

- 2026-12-27T02:44:13Z - Validate optional bilingual preview teasers in the site checker.

- 2026-12-27T02:50:13Z - Restore layouts before paint, retain all Arcade details and test slider synchronization.

- 2026-12-27T02:57:07Z - Combined the shared redesign with preview diagnostics and the protected Codenames spy API.

- 2026-12-27T02:57:59Z - Gate The Floor rooms and WebSocket upgrades behind site access while retaining preview room storage.

- 2026-12-27T02:58:00Z - Keep playable demo badges and ordering in all three library layouts without preview teasers.

- 2026-12-27T03:04:48Z - Keep demo navigation in a fixed order and preserve artwork backgrounds and dashed borders across layouts.

- 2026-12-27T03:06:28Z - Matched spy snapshot validation to the board generator and checked design module protection.

- 2027-01-01T15:38:07Z - Validated optional active team names in protected Codenames spy snapshots.

- 2027-01-01T22:39:57Z - Added authenticated, read-only Codenames player snapshots with separate IDs and storage.

- 2027-01-01T22:54:40Z - Keep player snapshots on the accepted spy revision and original expiry during retries.

- 2027-01-01T23:07:27Z - Synchronize optional Codenames countdowns through both protected board APIs.

- 2027-01-01T23:27:58Z - Share Codenames board validation with the Worker for sequential room settings.

- 2027-01-02T00:11:43Z - Combine authenticated Floor rooms with Codenames sharing, retaining both production and preview bindings.

- 2027-01-02T02:32:04Z - Prepare the existing Floor preview for both Durable Objects without deleting its rooms.

- 2027-01-02T02:32:37Z - Restore production migration order and verify the combined game-rooms-v1 schema.

- 2027-01-02T02:57:59Z - Render `demo: true` games in their own bilingual Demo
  games section below the main games across Studio, Arcade, and Index layouts.
