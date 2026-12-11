<img src="assets/icon.svg" width="64" height="64" alt="">

# code names

Created in [T3 Code](https://t3.codes).

The home page lists the available games. Codenames is available at
`/games/codenames/`, with five Arabic/German boards. Use **All games** in the
game header to return to the library. Existing browser saves are preserved.

The list is generated from `dist/catalog.mjs`. Add a playable game under
`dist/games/<id>/` and register it in the catalog to show it automatically.
See [SPEC.md](SPEC.md) for the catalog format and instructions for adding games.

Memory, Quiz, and Tic-tac-toe are empty, labeled placeholder pages for testing
the catalog's links and navigation back to the library.

From this repository's root folder, serve the editable static files locally with:

```powershell
py -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open `http://localhost:8000/`. There is no build or dependency installation step.
