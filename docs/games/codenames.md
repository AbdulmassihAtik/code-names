# Codenames specification

Code: [dist/games/codenames/](../../dist/games/codenames/). Public page:
`/games/codenames/`. Status: playable.

[The global specification](../../SPEC.md) owns shared website contracts.
This document owns Codenames behavior and design. Boards are variants within
this game, rather than separate library registrations.

## People and play

The original boards serve about 20 people split into four teams. A custom board supports two to four teams. Each team uses a clue to associate multiple words on the same board. The host resolves guesses and reveals tiles. The projector displays the shared board. Leaders use the solved bilingual key. Team discussion and clue collection happen outside the app.

## Boards

| Board | Grid | Tiles for each team | Neutral | Traps | Turn limit |
|---|---|---|---|---|---|
| 1–3, each | 6×6 | 7 | 7 | 1 | 10 |
| 4 | 7×7 | 9 | 12 | 1 | 12 |
| 5 | 8×8 | 12 | 15 | 1 | 14 |

Roles in boards.mjs are R (Falcons), B (Wolves), G (Tigers), Y (Bears), N (neutral) and X (trap). Each card has one underlying position and role, with Arabic and German words. Its number starts at 1 in the top-right and advances across each row. Boards 4 and 5 offer harder associations. A leader PDF uses one 16:9 page per board, both languages per tile, and matching positions and roles.

## Generated boards

The host can create one custom board (★) alongside the five published boards.
The host can reopen settings to
retrieve or reroll the seed. A non-default target opens extra options. Creating a
replacement requires confirmation if that slot has any actions. Switching
boards, changing language or resetting reveals never rerolls the board.

- Enter a case-sensitive seed (1–48 UTF-16 units after trimming), or use the
  random suggestion. Choose 2–4 teams, a square side of 4–8, and difficulty.
  Defaults are four teams, 6×6 and medium. Teams use R, B, G, Y in order.
- In simultaneous play the target defaults to round(0.76 × area / teams), matching the original
  four-team targets. Changing size or team count restores this default.
  Extra options contains a slider from 2 to floor((area − 2) / teams) and
  an automatic reset. Keep one trap and at least one neutral. The turn
  limit is target + 3. Only active teams appear in scores, traps, keys and ties.
- Edition 2 uses 496 Arabic–German pairs in 156 groups. Each group contains
  three or four words that can share a clue. Each round draws one unused
  group from each of 12 broad subjects in shuffled order. Easy partitions
  each team's words into triples and pairs. Medium gives each team
  floor((target − 1) / 2) pairs and fills the rest independently. Hard deals two
  words to a team and a related third to a rival, rotating through the other teams
  in shuffled order.
  A remainder of two splits across rivals, one stands alone. Neutrals and
  trap use separate contexts. Shuffle positions after dealing.
- This controls opportunities for multi-word hints. Incidental associations,
  ambiguous meanings and differences between languages still affect play.
  For example, a tableware clue is riskier if a rival owns the fork alongside
  your knife and spoon. The approach draws on [language graph and embedding
  research](https://doi.org/10.1613/jair.1.12665) and [cross-cultural clue
  research](https://aclanthology.org/2023.findings-acl.410/). No remote model
  or external vocabulary service is required.
- The NFC-normalized seed, settings and bank edition determine the board.
  New boards store `config.edition = 2`. Unversioned saves and spy links
  still use the original 128 groups and generation rules. Setup warns
  before replacing a legacy board. Freeze each edition’s bank and rules.

### Sequential play

Custom setup offers an optional **اللعب بالتناوب / Reihum spielen** switch.
The default and all five printed boards use simultaneous play. Changing mode
replaces the board. A waiting room can keep its invitation during setup. The usual confirmation applies
when the custom slot has progress. Old saves without `config.sequential`
keep their original rules and layouts.

The slider sets the last team's target. Each earlier team gets one more
word than the team after it, in score list order (R, B, G, Y). Two teams
get offsets +1/0, three get +2/+1/0 and four get +3/+2/+1/0. For n teams
reserve n(n−1)/2 extra cards and cap the base at
floor((area − 2 − extras) / n). Keep one trap and at least one neutral.
Deal the usual equal base first, then the extras from separate word groups
in team order before the trap, neutrals and final shuffle. Setup previews
the targets and the host and projector show an individual meter per team.

Teams manage turns at the table in list order. A correct guess allows
another guess. Stopping, a neutral, a rival word or the trap passes play
to the next team. The team that hit the trap gets just one guess on its
next turn, tracked at the table. The app confirms and scores each reveal
independently. There is no trap form, round button or turn limit. The first
team to complete its own target wins immediately, even on a rival's guess.
Undoing the final reveal reopens play.

### Choosing words

Use the five published boards as examples, especially the first three.
Prefer familiar things that connect in multiple ways. An anchor, sail and
compass suggest sailing, while a compass can also point to a hiking clue.
Borrow familiar ideas such as echo, pressure or shadow from later boards
when both translations work. Keep specialist vocabulary out of hard mode.

Use one word per language. Prefer accessible standard Arabic familiar to
Syrian speakers and everyday standard German used in NRW. Check for duplicate
forms without diacritics, near-synonyms and clues that work in only one
language. Favor coherent groups over a larger bank. The
[NRW vocabulary list](https://www.qua-lis.nrw.de/interaktiver-filter)
is a school spelling reference, not a complete familiarity test.
[Arabic diglossia research](https://doi.org/10.1017/S0305000918000302)
informs the preference for familiar standard forms. [Word association
norms](https://doi.org/10.3758/s13428-018-1115-7) motivate considering
several possible connections. Regional playtesting remains important.

## Team names

The host selects a name or pencil in the score panel to edit all active
teams. A name is plain text up to 20 UTF-16 units. Clearing it restores the
localized animal name. Names follow team colors across boards, languages,
reloads and resets. Renaming never changes scoring, turns or undo history.
The optional `teamNames` map is stored with the host's version-2 save.
The projector follows the host, and participants on the active board receive
only its active teams' names. Switching back to a shared board refreshes
those names. Only the host can edit them.

## Rules and state

- Hidden tiles start with a neutral appearance. Selecting a tile asks for confirmation. Cancel preserves the board. A confirmed reveal scores for the team that owns the tile, regardless of who guessed it. Revealing the same tile twice cannot award another point.
- Neutral tiles score zero. In simultaneous play, after a trap, the host identifies all teams that reached it. Each affected team is limited to one guess next turn. The host resolves guesses and applies this limit in play.
- In simultaneous play, finish at turn end if a team reached the target or the turn limit was reached. Highest score wins and equal highest scores share the win.
- Each board has its own action history. Undo removes the latest action on the active board. Reset clears that board. Switching boards preserves the others.
- The browser stores game progress locally and synchronizes the admin and display tabs in the same browser profile and origin. Another device or hostname has independent progress.
- Display mode is for projection in a trusted game. Spy and player pages follow host reveals across devices. The player API omits hidden roles, but signed-in users can still look up the five fixed boards in the game assets or reproduce a generated board if they know its settings and seed.

## Language, saved progress, and compatibility

The game supports Arabic and German using its own labels plus shared language
helpers. All original and generated boards show Arabic above German by default.
The host's “اللغتان” / “Beide Sprachen” switch beside the board heading
can limit cards to the selected site language. The projector follows this
preference, stored separately as `asmaa.plus.codenames.bilingual`. The spy
key always shows both languages. Reveal and undo confirmations follow the
card language preference. Cards in a row stretch together when words wrap. A language change updates the UI and closes stale
dialogs. Card coordinates stay fixed between languages. The shared appearance
preference applies to the host and player-display pages.

The save key is `asmaa.plus.game.v2`, with the existing version-2 format and
revision tracking. Its BroadcastChannel and navigator.locks namespace uses
that same key. The language key is the shared `asmaa.plus.language` preference.
Existing saves retain their five logs. Creating a custom board adds an optional
`config` (seed, size, count, difficulty, target and bank edition) and a sixth log at index 5.
Regenerate the cards from this configuration on restore and display sync.
If the custom slot is damaged, retain the five valid original logs.

The host opens a player-display window at the game's URL with `?view=display`.
The global routing contract preserves older root-level display links. In the
same browser profile and origin, host and display synchronize through storage
and BroadcastChannel; the display cannot perform host actions and hides the
**All games** host link. On both views, the header logo and name form one
link back to the game library.

## Countdown

Each board starts paused at 00:30. The host can start, pause, resume, add
or subtract 15 seconds, or reset to a paused 00:30. Adjustments work while
running or paused. The last five seconds use a warning color. At zero the
clock stops without affecting play. Start at zero starts a fresh 30 seconds.
The projector, spy and player views show the countdown without controls.
The timer stays above the cards as the board scrolls.

The optional save field `timers` maps board indices to remaining milliseconds
and a local start timestamp (zero when paused). Timers keep running through
reloads and board switches. Timer controls advance the revision independently
of undo history. Reveals, undo and turn changes leave the timer alone.
Resetting a board or replacing a generated board clears that board's timer.

## Shared room

The host opens **غرفة اللعب / Spielraum** above the cards. Use the current
board or configure 2–4 teams. Name teams before or after creating the room.
One invitation (`?view=room#…`) lasts 12 hours and requires normal site
sign-in. A waiting room can move to the custom slot if it has no other
active room. Changing settings through the lobby keeps the invitation and
roster. Removing a team clears affected assignments. Replacing a live
custom board closes its room.

Up to 64 guests choose unique trimmed names (1–24 UTF-16 units,
case-insensitive, NFC). A browser saves a random credential under
`asmaa.plus.codenames.seat.` plus room ID. Refreshing in that profile
resumes the seat. A name alone cannot reclaim one. Guests can leave while
waiting. The host can remove guests or close the room.

The lobby lists arrivals, team selectors and spy toggles. Waiting guests
see their own assignment without cards. At least one person must join
and everyone must have a team before Start. Missing spies get a warning
so teams sharing a physical screen can still play. Start locks roles.
Late arrivals wait for an assignment and join as regular players.
The host button shows the number waiting for assignment outside the dialog.

During play everyone sees numbered bilingual cards, team scores, reveal
count and timer. Only spies see unrevealed colors and can toggle private
X marks. Official reveals lock the mark, undo restores private marks and
reset clears them. Guests check every 1.2 seconds while visible and retry
connection failures. Removal, closure and expiry clear the view on the
next successful check. Hidden information seen earlier cannot be recalled.

Existing split spy and player links keep their legacy views and continue
syncing until replaced by a room or expired. New rooms never issue those
links. The host stores a per-board credential under
`asmaa.plus.codenames.spy.host.` plus board index. Spy marks use
`asmaa.plus.codenames.spy.marks.` plus room and seat identifiers.
The host saves a new credential only after successful creation for the
current board. Superseded updates stop retrying. Older board revisions
cannot overwrite newer ones.

## Game code map

| File in dist/games/codenames | Responsibility |
|---|---|
| index.html | Board, host controls, scores, dialogs, display controls, and return link |
| timer.mjs | Countdown arithmetic, shared display, host controls and duration exchange |
| entry.mjs, share.mjs, room-api.mjs | Route views, persist host credentials, publish snapshots and call the room API |
| lobby.mjs, join.mjs | Host roster, invitations, participant sign-in and waiting room |
| shared-board.mjs, spy.mjs | Shared participant board, private marks and legacy links |
| card-text.mjs | German word breaks shared by cards and spy maps |
| app.mjs | Input handling, rendering, confirmation dialogs, language updates, local persistence, and display synchronization |
| game.mjs | Action validation, scoring, turns, undo, reset, and save restoration |
| boards.mjs | Bilingual word lists, card positions, team roles, targets, and turn limits |
| generator.mjs, words.mjs, words-v1.mjs | Seeded dealing, constraints, current vocabulary and legacy bank |
| setup.mjs | Host settings, quota preview and replacement confirmation |
| strings.mjs | Game interface text with a translator using shared-label fallback |
| style.css | Game-specific board, score, dialog, and responsive styling |
| icons.mjs | Game-owned team and role icons extending the shared icon renderer |
| manifest.mjs, cover.svg | Library card metadata and decorative artwork |

## Acceptance checks

1. Load boards 1–5. Verify the table counts and match the board numbers and colors against the game-night answer key.
2. Cancel a reveal, confirm it, undo it, then refresh. Check the tile and score after each step.
3. Toggle bilingual cards on the host and verify the projector follows, the spy key stays bilingual and the setting survives reload. Switch languages mid-game. Check interface direction, tile positions, scores, and Western digits (0–9). Inspect long German words on the 8×8 board on a phone and a widescreen display in both themes.
4. Open the display in the same browser profile. Confirm a reveal in the host tab. Check that the display updates and has no host controls.
5. Exercise a trap with multiple affected teams, a tied finish, board switching, and a single-board reset.

6. Verify existing version-2 progress survives an update and navigation to the
   library and back. Check `/?view=display` and `/index.html?view=display`
   still reach the player display with query parameters and hash preserved.

7. Run `node --test scripts/codenames.test.mjs` for generation, overlap and
   state checks. Create a custom board, check the key and projector, reload,
   cancel replacement, then replace it and check original progress.

8. With Wrangler, open one invitation in separate browser profiles. Join,
   check duplicate names, assign teams, choose a spy, verify no cards until
   Start and compare the spy and regular board. Test private marks, refresh,
   a late arrival, undo, removal and closing the room.
9. Start the timer, join mid-countdown and compare all four views. Check
   pause, ±15 seconds, reset, reload, zero and visibility while scrolling.
10. Create a sequential 4×4 board with four teams. Check 5/4/3/2 targets,
    a trap without a team form, immediate victory and undo. Switch back
    to simultaneous play and confirm the round button returns.

## Layout and controls

Studio puts scores and round actions on the right on wide screens; Arcade puts
those panels on the left. Index places scores above the board and round actions
below. Narrow screens stack the panels and provide links between the board and
round controls. Board tabs show dimensions, including the custom ★ tab. The setup button stays beside the tabs or stacks below them on phones. The round panel shows the current round and limit. Index divides its score row among the active teams. The board title sits at the left
edge with an 8px inset and no size or round line above it. Changing language keeps the board,
tabs and scores in the same order. Score and round heading icons stay on the
right while the heading text follows the language. The player display follows the saved design
without showing the host slider. Switching designs never changes match state.

## Room recovery

Reloading the host in its original browser profile restores local progress
and room management. The shared server snapshot does not contain the host's
full event history. Moving host control between devices remains future work.

## Change history

- 2026-12-11T21:48:39Z - Extracted the existing Codenames specification from the global
  SPEC.md without changing gameplay. Added its code map and documented the
  existing save/display compatibility contracts. Earlier shared history
  remains in the global specification.
- 2026-12-12T23:27:06Z - Documented host layouts, stable board controls and mobile round navigation.

- 2026-12-25T17:00:11Z - Added seeded bilingual boards, adjustable team targets, association difficulty and custom-slot save compatibility.

- 2026-12-25T17:52:05Z - Replaced the key list with a synced bilingual spy map and private X marks.

- 2026-12-27T00:03:15Z - Curated a smaller single-word bank, varied clue subjects and preserved legacy games and spy links.

- 2026-12-27T00:45:29Z - Fixed score and round heading icon placement across languages.

- 2026-12-27T00:52:09Z - Removed the board subtitle and aligned both titles to the left.

- 2026-12-27T00:53:41Z - Linked the header logo and name to the library.

- 2026-12-27T02:50:13Z - Stabilized tablet navigation and separated the design slider from board tabs.

- 2026-12-27T02:57:07Z - Integrated the three shared layouts with generated boards, variable team counts and the spy view.

- 2026-12-27T03:06:28Z - Aligned the Arabic spy heading, adjusted small board heights on phones and added stale-link recovery.

- 2026-12-27T03:11:52Z - Stack header controls through 1120px to leave space for the custom board tab.

- 2027-01-01T15:38:07Z - Added editable names to the host score panel and synchronized labels to the display and spy map.

- 2027-01-01T15:51:43Z - Show bilingual cards by default and sync the host language mode to the projector.

- 2027-01-01T16:06:07Z - Preserve unplayed links, recover stale spy sessions and align bilingual cards and confirmations.

- 2027-01-01T16:13:30Z - Discard failed initial shares and stop superseded spy retries.

- 2027-01-01T22:39:57Z - Added a bilingual player link alongside the leader key that follows host reveals, undo and reset.

- 2027-01-01T22:54:40Z - Document paired link validation, shared expiry and player acceptance checks.

- 2027-01-01T23:07:27Z - Added a shared per-board countdown with host controls and read-only displays.

- 2027-01-01T23:27:58Z - Added optional sequential play with staggered word targets and immediate wins on custom boards.

- 2027-01-02T00:11:07Z - Replaced separate invitations with a shared lobby, team assignment, spy selection and explicit start.
