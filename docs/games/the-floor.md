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
board and sound cues are not implemented. Remote-device rooms are available
through the Cloudflare Worker in addition to the original local mode.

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

In local mode, open the controller, prepare a duel, and use **Open presentation** to open the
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

### Phone controller and tablet presentation

On the phone, select **Connect another device / Create room** (pause a local duel
first if necessary). This creates an empty room; local progress is not uploaded.
Copy the presentation link, send it to the tablet, and open it there. Prepare a
duel on the phone and start. Both devices need internet access to the same
deployment, but need not share a browser, account, profile, or Wi-Fi network.
The share panel collapses when preparing a duel and can be reopened. On narrow
controller screens the duplicate flag preview is hidden to keep scores and
judging controls close together; the tablet always shows the full presentation.

The controller URL stores `room` and the private `control` capability in its
fragment so refresh can restore control without cookies or local storage.
Share only the generated presentation URL, which contains a `room` query
parameter and never the control capability. Anyone with the controller URL can
control that room. The local Web Lock is released when entering remote mode;
remote controllers use server revisions to reject conflicting commands.
Multiple displays can read one room. Room links expire 24 hours after creation.
Return to local mode to create a fresh room after expiry. Room creation failure
leaves the local game available. Device language and theme remain independent.

`worker/floor-room.mjs` stores the authoritative state in a Durable Object
(lazily cached per warm instance with copy-on-write persistence and alarm
invalidation) and uses the Cloudflare WebSocket Hibernation API to push updates
to connected controllers and displays immediately. Connecting over WebSocket
delivers the current snapshot (`state`, `revision`, `serverNow`, `expires`)
immediately and never carries the controller capability in the URL; commands
over WebSocket include the controller capability in the message payload
alongside the last observed revision and either `prepare` with names/seconds or
`correct`, `pass`, `pause`, or `resume`. Equivalent `GET` and `POST` HTTP
endpoints remain supported (with Bearer authorization on `POST` and bounded body
parsing outside the concurrency lock). The server validates input, shuffles its
deck, applies transitions using server time, serializes mutations with storage
I/O, skips redundant writes/broadcasts for semantically ineffective actions
(such as judging during a pass penalty), and broadcasts state changes to all
other sockets in the room even if the sender socket drops. It never trusts a
client deadline or full state. A stale revision returns 409 and the latest
snapshot; the client updates the view and does not replay the command. Expiry is
derived in both clients and persisted by the server on the next interaction.

Clients keep a single WebSocket open with an adaptive `ping`/`pong` heartbeat
(`10 s` while a duel is running, `25 s` while idle/paused/finished) handled via
Durable Object WebSocket auto-response (avoiding wakeups and continuous polling
requests). Reconnects use jittered backoff (`400 ms` up to `20 s`), reset retry
attempts only after a valid snapshot arrives, pause while offline, and reconnect
promptly on `online` and page wake events, with a four-second ack/pong timeout.
The render timer runs only while a duel is actively running and avoids redundant
DOM writes; state and status updates are coalesced into one render per message.
Both screens connect first and then preload/decode the upcoming flags in the
deck (skipping preloads on narrow remote controllers where the duplicate flag
preview is hidden). On remote judging actions (`correct`, `pass`, `pause`,
`resume`), the controller applies an optimistic local preview immediately so the
host can read the next flag and answer without waiting for the round-trip, then
reconciles to the authoritative server ack (or rolls back on 409 conflict or
disconnect). Timers interpolate with a monotonic client clock calibrated to
server timestamps and half the round-trip on connect sync and low-jitter command
acks; different device wall clocks do not change game time. Commands take effect
at server receipt, so network latency still affects live judging. Offline
clients hide stale pictures/clocks and disable judging; they retry and load the
latest snapshot on reconnect. A failed command is not automatically resent
because the server may already have applied it. Clocks continue through
disconnection or closure: pause before leaving. Expired/invalid room responses
(`4004`/404, `4003`/403) stop retries and display their specific reason across
status and presentation areas. One room cannot read or modify another room's
state.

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
These local save/lock requirements apply only to local mode; remote mode reads
server snapshots and does not synchronize through or overwrite local saves.

Arabic/RTL and German/LTR use the shared language helper and preference. Language
changes preserve the duel and synchronize between windows. Appearance follows
shared light/dark/system preferences. User-entered names render as text. SVG
filenames and accessible image labels do not reveal answers in the presentation.

## Code and validation

- `engine.mjs`: pure duel transitions, deadline calculations, and shuffling.
- `app.mjs`: controller/presentation rendering, storage sync, exclusive ownership.
- `room.mjs`: remote credentials, share URLs, polling, clock calibration, commands.
- `config.mjs`: server/client deck size contract, checked against the visual deck.
- `worker/floor-room.mjs`: room storage, authorization, command validation, expiry.
- `deck.mjs`, `flags/`: bilingual answers and local visual prompts.
- `index.html`, `display.html`, `style.css`, `strings.mjs`: game-owned UI.
- `manifest.mjs`, `cover.svg`: catalog metadata and decorative artwork.
- `scripts/the-floor.test.mjs`: timer, pass, pause, expiry, recovery, deck tests.
- `scripts/the-floor-room.test.mjs`: room permissions, input validation, concurrent
  commands, persistent state, expiry, and Worker routing tests.

Run `node scripts/check-site.mjs`,
`node --test scripts/the-floor.test.mjs scripts/the-floor-room.test.mjs`, and
`npx wrangler deploy --dry-run` for room/backend changes. Use `npx wrangler dev`
for cross-device runtime checks; the Python static server supports local mode only.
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
7. In separate browser profiles, create a room on a phone-sized controller and
   open the shared link on a tablet-sized display. Check preparation, turns,
   pass, pause, refresh, independent languages and mismatched device wall clocks.
8. Disconnect each device, verify stale content/controls are hidden or disabled,
   reconnect and verify recovery. A viewer must receive 403 when sending a
   command without a controller token. Confirm rooms never share state.

## Change history

- 2026-12-12T17:41:25Z - Added the two-screen flag-duel demo, host judging,
  independent countdowns, timed pass lockout, pause/recovery, exclusive local
  controller, bilingual responsive UI, local deck and focused engine tests.

- 2026-12-12T18:02:24Z - Added phone/tablet rooms with read-only presentation
  links, server-authoritative timing, controller capabilities, refresh and
  disconnect recovery, compact phone controls, and room regression tests.

- 2026-12-23T14:28:08Z - Switched remote room sync from 500 ms HTTP polling to
  Durable Object Hibernation WebSockets with auto-response `ping`/`pong`,
  added flag SVG preloading on both screens, and added controller optimistic UI
  with server-ack reconciliation to reduce latency and Cloudflare usage.

- 2026-12-23T14:41:46Z - Optimized client and Durable Object room efficiency:
  event-driven rendering with minimal DOM writes, coalesced room callbacks,
  jittered offline-aware reconnect backoff, accurate terminal stop reasons,
  filtered RTT calibration, adaptive active/idle heartbeats, connection-first
  deck-prioritized flag preloading/decoding, modulepreload, DO instance room
  cache, no-op write/broadcast skipping, and guarded sender acks.
