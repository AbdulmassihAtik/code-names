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

Memory, Quiz, and Tic-tac-toe are empty, labeled placeholder pages for testing
the catalog's links and navigation back to the library.

From this repository's root folder, serve the editable static files locally with:

```powershell
py -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open `http://localhost:8000/`. No frontend build is required. This static server
supports local play only.

The Floor supports a phone controller and tablet presentation. Use its **Create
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
