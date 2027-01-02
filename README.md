<img src="assets/icon.svg" width="64" height="64" alt="">

# code names

Created in [T3 Code](https://t3.codes).

The home page lists the available games. Codenames is available at
`/games/codenames/`, with five Arabic/German boards. Use **All games** in the
game header to return to the library. Existing browser saves are preserved.

Each game owns its files and bilingual card metadata in `dist/games/<id>/`.
The home page lists the manifests registered in `dist/catalog.mjs`; common
language, appearance, and UI helpers live in `dist/shared/`.
See [SPEC.md](SPEC.md) for the architecture, manifest format, and game directory,
[docs/games/](docs/games/) for each game's behavior and acceptance checks, and
[AGENTS.md](AGENTS.md) for the spec-update convention before commits.

Memory, Quiz, and Tic-tac-toe are playable local demos, labeled with a Demo
badge and shown in a separate Demo games section below the main games.

The deployed site is protected by a shared PIN checked by a Cloudflare Worker.
All game pages and assets pass through the gate; individual games need no auth
code. The library header includes **Abmelden / خروج** to sign out.

## Local development and deployment

For the full site, create an ignored `.dev.vars` file in the repository root:

```dotenv
SITE_PIN="your-6-to-12-digit-PIN"
SESSION_SECRET="your-random-signing-key-at-least-32-characters"
```

Replace both placeholders. Prefer a randomly generated 12-digit PIN; do not use
a birthday or repeated digits. Generate a signing key locally with
`node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
Never paste real secrets into source files, command-line flags, or chat.

Run the Cloudflare runtime (requires Node.js and Wrangler via npx):

```powershell
npx wrangler dev --local
```

Open the localhost URL Wrangler prints. `.dev.vars` is for local development
only and is excluded from Git. Configure production secrets using Wrangler's
interactive prompts, then deploy:

```powershell
npx wrangler secret put SITE_PIN
npx wrangler secret put SESSION_SECRET
npx wrangler deploy
```

For Cloudflare Worker Previews (branch previews), secrets are not inherited
from production. Set `SITE_PIN` and `SESSION_SECRET` on the Preview base config
in the Cloudflare Dashboard (**Settings → Variables and secrets → Previews
Base**) or via Wrangler:

```powershell
npx wrangler preview base-config secret put SITE_PIN
npx wrangler preview base-config secret put SESSION_SECRET
```

Secret values belong in Cloudflare's secret storage, never `wrangler.jsonc`.
Missing or invalid configuration returns HTTP 503 rather than exposing assets.
For a new Worker, configure both secrets before treating its deployment as ready.
Changing either secret invalidates existing seven-day sessions.
Run `npx wrangler deploy --dry-run` to validate packaging without publishing.

For visual/game-only work without the access gate, the static server still works:

```powershell
py -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open `http://localhost:8000/`. This bypasses authentication and cannot test login
or logout. Do not publish `dist/` directly or expose another static deployment:
only the Worker deployment provides protection. There is no frontend build step.

The PIN controls access to the hosted site, not public repository contents or
copies already downloaded. Cloudflare's per-IP rate limiter allows five login
attempts per minute per location (IPv6 addresses share a /64 network budget);
it is approximate and does not provide a
global botnet-resistant lockout. Use a random long PIN. Shared-PIN access does
not identify people; logout clears that browser's cookie, while secret rotation
revokes all sessions, including copied cookies. There is no individual session
revocation database.

The Floor supports a phone controller and tablet presentation. Sign in on both devices. Use its **Create
room** button, copy the presentation link to the tablet, then prepare and start
the duel on the phone. Share the generated presentation link, not the private
controller address. Rooms last 24 hours; pause before closing the controller.

For remote-room development, run `npx wrangler dev` instead of the static server.
Cloudflare deployment uses `wrangler.jsonc`, including the Worker entry point,
`ASSETS` binding, `FLOOR_ROOMS` Durable Object binding and SQLite migration. A
static-assets-only upload does not provide room synchronization. Validate with:

```powershell
node --test scripts/the-floor.test.mjs scripts/the-floor-room.test.mjs
npx wrangler deploy --dry-run
```

Run the lightweight structural checks with Node.js:

```powershell
node scripts/check-site.mjs
```

This checks registrations, translations, exact path casing, local assets,
dependency boundaries, page contracts, storage safeguards, and JavaScript
syntax. Visual layout and gameplay still need focused manual checks.

When changing the checker or shared theme/placeholder helpers, run the focused
regression cases with Node's built-in runner:

```powershell
node --test scripts/check-site.test.mjs
```

For access-control changes, also run:

```powershell
node --test scripts/access.test.mjs
```

Verify with `wrangler dev`: anonymous deep links and game assets redirect;
incorrect PINs fail; correct login returns to the requested page; logout locks
it again; throttling returns 429. Check the PIN page on mobile and desktop in
Arabic/German and light/dark themes. Production HTTPS and secret configuration
must also be checked after deployment.
