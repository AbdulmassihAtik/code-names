# The Floor specification

Code: [dist/games/the-floor/](../../dist/games/the-floor/). Status: playable demo.
Controller: `/games/the-floor/`. Presentation: `/games/the-floor/display.html`.
[The global specification](../../SPEC.md) owns shared website contracts.

## Scope and people

An independent demo inspired by The Floor's timed identification duel. Two
players identify pictures aloud; a third person controls and judges the game.
There is no speech recognition. The demo supplies 24 locally drawn SVG country
flags, with Arabic and German answers. These are identification illustrations,
not photographs or official production assets. Some proportions are normalized
for the display. Brands, more categories, territory ownership, a tournament
board, sound cues, and remote-device rooms are not implemented.

## Rules

- The controller enters two names (up to 32 characters) and selects 45 or 60
  seconds per player. Preparing a duel shuffles the deck and waits for Start.
  Player 1 starts. Setup edits apply only when preparing the next duel.
- Only the active player's clock runs. Correct moves to the next picture and
  switches players immediately. Wrong guesses need no action: the player can
  keep guessing while their clock runs.
- Pass retains the active player and advances the deck, hiding the next picture
  for three seconds while the clock continues. Correct and Pass are disabled
  during this delay. This is a timed lockout, not an instant subtraction.
- Pause freezes the clock and any remaining pass delay and hides the picture.
  Resume restores both. The answer remains available to the controller.
- Zero time ends the duel and declares the other player the winner. Expiry takes
  precedence over any button pressed at the deadline. Finished games cannot resume.
- After all 24 pictures, the same shuffled deck repeats. This limitation is
  disclosed in the on-page rules. Preparing another duel reshuffles the deck.
- Preparing a new duel while running or paused asks before replacing progress.
  There is no undo. Keyboard shortcuts outside interactive controls: Left =
  Correct, Right = Pass, Space = Pause/Resume; key repeats are ignored.

## Two-screen operation

Open the controller, prepare a duel, and use **Open presentation** to open the
other page in a new tab/window. Move that window to the projector/second monitor.
Both windows must use the same origin and browser profile on the same computer.
Different devices, ports, hostnames, browsers, and private profiles do not share
the game. Use HTTP localhost or HTTPS, not file URLs. The presentation has a
fullscreen button and shows player names, clocks, pictures, turn, and winner;
it has no answer panel or judging controls. This is trusted local projection,
not server-enforced answer secrecy: the static answer deck is browser-accessible.

The controller holds an exclusive Web Lock for its document lifetime. Another
controller remains read-only with instructions to close the first and reload.
Display pages need no lock. A modern browser supporting Web Locks and local
storage is required; unavailable controller capabilities display an error.
Pause before closing the controller: a running duel continues against its saved
deadline, including when a tab closes, reloads, or is background-throttled.
Changing the operating system clock during a duel is unsupported.

## State and localization

Game namespace and snapshot key: `asmaa.game.the-floor.v1`. The same prefix owns
the `.controller` Web Lock and transient `.probe` storage capability check.
No other game's state is read or cleared. Snapshots contain `version`, `names`,
`remaining` (milliseconds per player), `active`, `status`, `deadline` (epoch ms),
`blockedUntil`, `penaltyLeft`, `deck` (card indices), `cursor`, and `winner`.
The game validates loaded snapshots and ignores malformed or incompatible data.
There is one duel per browser profile/origin. State transitions persist to local
storage, and storage events update other windows. Both pages calculate visible
time and expiry from the same deadline, rather than counting interval ticks.
Reload reads the last snapshot; paused state stays paused. The controller
persists expiry when it next runs. Local storage failure disables its controls.

Arabic/RTL and German/LTR use the shared language helper and preference. Language
changes preserve the duel and synchronize between windows. Appearance follows
shared light/dark/system preferences. User-entered names render as text. SVG
filenames and accessible image labels do not reveal answers in the presentation.

## Code and validation

- `engine.mjs`: pure duel transitions, deadline calculations, and shuffling.
- `app.mjs`: controller/presentation rendering, storage sync, exclusive ownership.
- `deck.mjs`, `flags/`: bilingual answers and local visual prompts.
- `index.html`, `display.html`, `style.css`, `strings.mjs`: game-owned UI.
- `manifest.mjs`, `cover.svg`: catalog metadata and decorative artwork.
- `scripts/the-floor.test.mjs`: timer, pass, pause, expiry, recovery, deck tests.

Run `node scripts/check-site.mjs` and `node --test scripts/the-floor.test.mjs`.
Focused acceptance checks:

1. Prepare named players and open presentation; Start reveals the same flag in
   both windows, with an answer only in the controller.
2. Correct switches active player and flag; wrong answers simply consume time.
   Pass blocks judging and hides the image for three seconds without switching.
3. Pause during a pass, wait, resume: clocks and remaining penalty were frozen.
4. Reload either page; verify synchronized state, preserved pause, and running
   deadlines. Open another controller and verify its controls are disabled.
5. Reach zero, including during a pass: both pages announce the same winner.
6. Check keyboard operation, narrow mobile layout, Arabic/German, light/dark,
   local image loading, and presentation fullscreen. No answer text appears in
   the presentation DOM. Check reset confirmation and a new shuffled duel.

## Change history

- 2026-12-12T17:41:25Z - Added the two-screen flag-duel demo, host judging,
  independent countdowns, timed pass lockout, pause/recovery, exclusive local
  controller, bilingual responsive UI, local deck and focused engine tests.
