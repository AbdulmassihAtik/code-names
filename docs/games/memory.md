# Memory specification

Code: [dist/games/memory/](../../dist/games/memory/). Public page:
`/games/memory/`. Shared contracts: [global specification](../../SPEC.md).

## Demo rules

Two to four people take turns on one device. Choose the player count and age
group, then start a round. The age group determines the number of pairs.

| Age group | Pairs | Cards |
|---|---:|---:|
| 7–9 | 4 | 8 |
| 10–12 | 6 | 12 |
| 13–15 | 8 | 16 |
| 16–21 | 12 | 24 |

Player 1 goes first. On each turn, reveal two different hidden cards. A match
stays visible, earns one point, and gives the same player another turn. After a
mismatch, both cards stay visible for 1.1 seconds and then turn over before
play passes to the next player. The board accepts no other flips during that
pause. The round ends when every pair is matched and announces everyone with
the highest score. Starting a new round applies the current selections,
reshuffles the cards, and resets the scores and turn.

## State and interface

`app.mjs` keeps the shuffled board, current turn, revealed cards, and scores in
page memory. Reloading starts over. The demo has no save namespace or
synchronization channel. The shared helpers manage the website's language and
appearance preferences. Switching language updates the metadata, controls,
scores, status, and card labels in place while preserving play and focus.

`manifest.mjs` owns the bilingual library copy and sets `demo: true` so the
library marks the card as a demo and renders it in the separate demo games
section below the main games.
The game page also shows the shared bilingual demo badge beside the heading.
`strings.mjs` owns the game's Arabic and German strings, and `memory.css` styles
the responsive board and controls. Hidden cards have numbered accessible names. Revealed
cards also announce the picture, and matched cards leave the keyboard tab
order. The turn, mismatch, and result messages use a live status region.

## Acceptance checks

- The library card opens this game's URL, which also loads directly.
- Choose each age group and confirm the deck size. Try rounds with two, three,
  and four players.
- Match a pair, verify the point and same turn, then miss a pair and verify the
  brief lock and turn handoff. Finish rounds with a single winner and a tie.
- Start a new round during the mismatch pause and confirm that the old timer
  does not alter the new round.
- Switch Arabic/German during a round and verify that direction and labels
  change while the cards, scores, turn, and focus are preserved.
- Use the controls and board with a keyboard and at a narrow viewport. Check
  light, dark, and system appearance.
- **All games** returns to the library without changing another game's saves.

## Shared navigation

The logo returns to the library. The localized design slider shares the
Studio, Arcade and Index preference without resetting play.

## Change history

- 2026-12-11T21:48:39Z - Created a minimal game-owned specification for the existing
  navigation placeholder; no gameplay or website behavior changed.

- 2026-12-11T22:34:53Z - Replaced the placeholder with a bilingual pass-and-play
  matching demo for two to four players, with age-based decks and round scoring.

- 2026-12-12T19:13:52Z - Marked the manifest with `demo: true` and added the
  shared bilingual demo badge to the game page heading.

- 2026-12-12T23:27:06Z - Added library preview metadata and the shared design selector.

- 2026-12-27T02:58:00Z - Retain playable demo controls and the design slider, removing the preview teaser.

- 2026-12-27T03:04:48Z - Keep the design control stable across languages.

- 2027-01-02T02:57:59Z - Document placement in the separate library demo games section.
