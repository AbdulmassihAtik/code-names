# Battleship specification

Code: [dist/games/battleship/](../../dist/games/battleship/). Public page:
`/games/battleship/`. Shared contracts: [global specification](../../SPEC.md).

## Organizer flow

The organizer runs one in-person match on one device. At setup they choose a
6×6 or 8×8 board, two to four teams, optional team names, one age group, and
one or more trivia categories with available questions. Settings are locked
once placement starts.

Each team has its own board and takes the screen in turn to place generic
straight ships. The 6×6 fleet has lengths 3, 2, and 1. The 8×8 fleet has
lengths 4, 3, and 2. Ships may touch and cannot overlap or extend past the
edge. A team places its longest ship first and can remove its latest ship
until it confirms its fleet. Confirmation hides that board before handoff.

## Turns and scoring

- Team 1 starts. The active team chooses an opponent and a coordinate on
  that team's board. Boards share the same A–H and 1–8 coordinate scheme
  in both languages.
- Water is marked and ends the turn. Selecting a ship cell reveals the cell
  in the defending team's color and opens a trivia prompt for the active
  team. The organizer can reveal the suggested answer and judge the spoken
  response.
- A wrong answer leaves the revealed cell intact and ends the turn. A later
  turn may target it again. A correct answer marks the cell as hit and earns
  one point, or two points total for a hit that sinks the ship. Resolved hits
  and water cannot be selected again.
- Turns rotate after every resolved shot. Teams with no ships left are
  skipped and cannot be targeted. The match ends with one fleet afloat.
  The final result highlights the highest points total and includes all
  tied teams, including teams that were eliminated.
- Undo rolls back the current unresolved shot or the latest completed shot,
  including the target cell, turn, score, fleet status, and question usage.
  Undo also works after the match ends.

## Question bank and saves

[The shared trivia bank](../../dist/shared/trivia-bank.mjs) contains categories,
age groups (7–9, 10–12, 13–15, 16–21), and sample bilingual question and answer
pairs. The setup dashboard can add, edit, or delete entries locally. Other
games can import the shared defaults. Repository edits change those defaults
for future matches. Browser overrides are local to Battleship.

A match takes a copy of the selected pool when placement begins. A randomized
draw uses each question once per cycle and avoids repeating the last question
at the start of the next cycle when the pool has an alternative.

The `asmaa.game.battleship.v1` local-storage record holds the setup draft,
active match (including pending question), pre-shot history, and local
question overrides. Reloading resumes the match and hides any team placement
grid until requested. Starting a new match clears the current match and its
history and keeps the setup draft and local question edits. Run the match in
one tab.

## Acceptance checks

- Start both board sizes and select two, three, or four teams. Verify names
  and question filters before placement and confirm the fleets privately.
- Check water, wrong answers, retried revealed cells, regular hits, sinking,
  elimination, the end of the match, and undo.
- Reload during placement and with a question open, and check that the
  current phase resumes with the correct information visible.
- Add, edit, and delete a question during setup and check the matching pool
  count. Switch Arabic and German and verify that coordinates stay stable.
- Verify the library link, keyboard access, narrow layout, and appearance modes.

## Shared navigation

The logo returns to the library. The localized design slider shares the
Studio, Arcade and Index preference without resetting play.

## Change history

- 2026-12-11T22:31:51Z - Added the Battleship development page, bilingual
  manifest, and initial game specification.

- 2026-12-11T22:53:49Z - Implemented the organizer console, private fleet placement,
  question-gated scoring, undo, local progress, and question editing.

- 2026-12-27T02:57:58Z - Use the shared design slider and library navigation.

- 2026-12-27T03:04:47Z - Keep the design control stable across languages.
