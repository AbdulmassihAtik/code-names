# The Floor specification

Code: [dist/games/the-floor/](../../dist/games/the-floor/). Status: playable beta, labeled in the library and on both screens.
Controller: `/games/the-floor/`. Presentation: `/games/the-floor/display.html`.
[The global specification](../../SPEC.md) owns shared website contracts.

## Scope and people

An independent demo inspired by The Floor's timed identification duel. Two
players identify pictures aloud; a third person controls and judges the game.
There is no speech recognition. The demo supplies local SVG identification cards
across five categories (**Flags**, **Maps**, **Brands**, **Landmarks**, and
**Symbols & Signs**), each divided into selectable subcategories, with Arabic
and German answers. Cards use anonymous numeric filenames (`cards/001.svg`, etc.)
without embedded metadata tags so filenames and accessible labels never reveal
answers. These are identification illustrations, not photographs or official
production assets. Territory ownership, a tournament board, and sound cues are
not implemented. Remote-device rooms are available through the Cloudflare Worker
in addition to the original local mode.

## Categories, subcategories, and difficulty

- **Categories and multi-select subcategories**:
  - **Flags**: Europe, Asia, Africa, Americas, Oceania.
  - **Maps**: Europe, Asia & Oceania, Africa, Americas (country outlines
    highlighted against subtle neighboring landmass context).
  - **Brands**: Cars, Technology & Apps, Fashion & Sports, Food & Everyday
    (wordless brand emblems/marks so text does not reveal the answer).
  - **Landmarks**: Europe, Middle East & Africa, Asia & Oceania, Americas.
  - **Symbols & Signs**: Traffic Signs, Currencies, Science & Hazard, Music &
    Culture.
- **Smooth 5-level multi-select difficulty**:
  - Levels `1` (Very easy) through `5` (Expert) can be toggled independently
    (e.g. `1` + `2`, `2` + `3` + `4`, or **Select all** for `1`–`5`) to expand
    the active card pool.
  - Each card stores an inclusive difficulty span `[minLevel, maxLevel]` within
    `1..5` calibrated to everyday familiarity (household items span `[1, 2]`,
    widely known staples `[1, 3]` or `[2, 3]`, general knowledge `[2, 4]`,
    harder items `[3, 5]`, and deep cuts `[4, 5]` or `[5, 5]`).
  - A card matches whenever at least one selected level `L` satisfies
    `minLevel <= L <= maxLevel`, producing a deduplicated union across selected
    levels. Adjacent levels overlap smoothly while Level 1 and Level 5 stay
    disjoint, keeping even narrow single-subcategory pools playable at every
    difficulty.
  - For this beta audience, levels 1 and 2 prioritize North Africa and
    familiar American countries. Keep Brazil and Mexico accessible, with
    Argentina and South Africa from level 2. Most sub-Saharan, Central and
    South American flags and outlines start at level 3 or higher.
  - Landmark starter rounds favor widely recognized silhouettes. Keep less
    familiar structures and similar skyline towers for higher levels. Use
    architectural details and landscape cues without text on the image.
    Rebalance both catalog tables together without reordering saved card IDs.
  - The setup form shows a live matching card count and prevents preparing an
    empty deck when no subcategories or no difficulty levels are selected.

## Rules

- The controller enters two names (up to 32 characters), chooses 45 or 60
  seconds per player, selects a category, one or more subcategories, and one or
  more difficulty levels (`1`–`5`). Preparing a duel filters and shuffles the
  matching deck and waits for Start. Player 1 starts. Setup edits apply only
  when preparing the next duel.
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
- After all cards in the selected deck, the same shuffled order repeats. This
  limitation is disclosed in the on-page rules. Preparing another duel reshuffles
  the deck.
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
alongside the last observed revision and either `prepare` with names/seconds/topic
or `correct`, `pass`, `pause`, or `resume`. Equivalent `GET` and `POST` HTTP
endpoints remain supported (with Bearer authorization on `POST` and bounded body
parsing outside the concurrency lock). The server validates input (including
category, subcategories, and difficulty against the shared catalog), filters and
shuffles its deck, applies transitions using server time, serializes mutations with storage
I/O, skips redundant writes/broadcasts for semantically ineffective actions
(such as judging during a pass penalty), and broadcasts state changes to all
other sockets in the room even if the sender socket drops. It never trusts a
client deadline or full state. A stale revision returns 409 and the latest
snapshot; the client updates the view and does not replay the command. Expiry is
derived in both clients and persisted by the server on the next interaction.
If that interaction is a rematch, validate its revision before persisting the
timeout so the host can prepare the next duel immediately. Late judging and
duplicate commands still fail. A finished duel needs no reset confirmation.

Clients keep a single WebSocket open with an adaptive `ping`/`pong` heartbeat
(`10 s` while a duel is running, `25 s` while idle/paused/finished) handled via
Durable Object WebSocket auto-response (avoiding wakeups and continuous polling
requests). Reconnects use jittered backoff (`400 ms` up to `20 s`), reset retry
attempts only after a valid snapshot arrives, pause while offline, and reconnect
promptly on `online` and page wake events, with a four-second ack/pong timeout.
The render timer runs only while a duel is actively running and avoids redundant
DOM writes; state and status updates are coalesced into one render per message.
Both screens connect first, decode the current and next three pictures on
a deck or cursor change, and preload up to three more. Hidden or replaced
pictures lose their previous source. Skip preloads on narrow controllers where the
duplicate picture preview is hidden. Show the pass countdown in the phone
status line. Keyboard shortcuts respect disabled controls. On remote judging actions (`correct`, `pass`, `pause`,
`resume`), the controller applies an optimistic local preview immediately so the
host can read the next flag and answer without waiting for the round-trip, then
reconciles to the authoritative server ack (or rolls back on 409 conflict or
disconnect). Timers interpolate with a monotonic client clock calibrated to
server timestamps and half the round-trip on connect sync and low-jitter command
acks; different device wall clocks do not change game time. Commands take effect
at server receipt, so network latency still affects live judging. Offline
clients hide stale answers, pictures and clocks and disable judging; they retry and load the
latest snapshot on reconnect. A failed command is not automatically resent
because the server may already have applied it. Clocks continue through
disconnection or closure: pause before leaving. Expired/invalid room responses
(`4004`/404, `4003`/403) stop retries and display their specific reason across
status and presentation areas. Invalid controller links offer local recovery.
Opening a socket times out after eight seconds. On wake, require a fresh
timestamped sync within four seconds before enabling controls. After repeated
handshake failures, probe room access over HTTP. A 401 stops retries and
prompts the player to reload and sign in again. One room cannot read or modify another room's
state.

## State and localization

Game namespace and snapshot key: `asmaa.game.the-floor.v1`. The same prefix owns
the `.controller` Web Lock and transient `.probe` storage capability check.
No other game's state is read or cleared. Snapshots contain `version`, `names`,
`remaining` (milliseconds per player), `active`, `status`, `deadline` (epoch ms),
`blockedUntil`, `penaltyLeft`, `deck` (filtered card indices), `cursor`,
`winner`, and `topic` (`{category, subcategories, difficulties}` or `null`,
with legacy single `difficulty` payloads normalized into `difficulties`).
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
- `room.mjs`: remote credentials, share URLs, WebSocket sync, clock calibration, commands.
- `config.mjs`: server/client catalog metadata, topic normalization, and smooth
  difficulty deck filtering, aligned with the visual deck.
- `worker/floor-room.mjs`: room storage, authorization, command validation, expiry.
- `deck.mjs`, `cards/`, `asset-licenses.txt`: bilingual answers, local visual
  prompts across all categories, and open-asset attribution.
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

## Shared navigation

The logo returns to the library. The localized design slider shares the
Studio, Arcade and Index preference without resetting play.
Both the controller and windowed presentation expose the slider. Fullscreen
hides the slider and navigation. Tabs in the same browser profile follow the
saved preference. Separate devices can choose independently.

Studio places illuminated clocks above a dark picture stage. Arcade places
contrasting player tiles on either side of the picture, moving them below it
on narrow stages. Index stacks clocks beside the picture and switches to a
compact row above it on narrow stages. Each design also styles the private
answer and judging controls. The compact phone room controller keeps the
picture hidden. Changing designs must preserve the current card and timers.
Sign in on both devices before creating or joining a remote room.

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

- 2026-12-23T15:16:01Z - Added multi-category question setup (Flags, Maps,
  Brands, Landmarks, Symbols & Signs) with multi-select subcategories, smooth
  5-level overlapping difficulty (plus All), live pool counts, localized arena
  topic headers, 437 anonymized local SVG cards, active-deck-scoped preloading,
  server-authoritative topic filtering in `FloorRoom`, and catalog/room tests.

- 2026-12-23T18:01:12Z - Changed difficulty selection from single-choice to
  multi-select toggle levels (`1`–`5` with Select all), unioning cards across
  all chosen levels in `config.mjs`, controller UI, and `FloorRoom` while
  keeping legacy single-difficulty normalization compatible.

- 2026-12-27T02:57:59Z - Use the shared design slider and library navigation.

- 2026-12-27T03:04:48Z - Keep the design control stable across languages. Hide it on the presentation.

- 2026-12-27T03:11:24Z - Use theme action colors for selected difficulty contrast.

- 2027-01-01T22:27:56Z - Explore three duel layouts on the controller and presentation, with a windowed presentation slider.

- 2027-01-02T00:11:43Z - Mark the playable duel as a beta for player testing in Arabic and German.

- 2027-01-02T00:13:49Z - Allow immediate remote rematches after timeout and include the full flag-icons license.

- 2027-01-02T00:15:45Z - Avoid repeated picture decoding on clock ticks and lock local judging during room creation.

- 2027-01-02T00:18:36Z - Refresh clocks on wake, recover from connection failures, show phone penalties and limit image preloads.

- 2027-01-02T00:23:43Z - Handle missed offline events on wake, clear stale room indicators and refine the Arabic beta description.

- 2027-01-02T02:24:00Z - Rebalance flags, maps and landmarks for beta players and redraw 39 landmark cards.
