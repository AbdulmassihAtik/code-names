# Quiz specification

Code: [dist/games/quiz/](../../dist/games/quiz/). Public page:
`/games/quiz/`. Shared contracts: [global specification](../../SPEC.md).

## Demo rules

Two to four players share one device. At setup, choose a single age group for
the round (7–9, 10–12, 13–15, or 16–21). Each group has four bilingual questions
with three answer choices, ranging from basic facts to multistep reasoning.
The game shuffles the selected group and gives one distinct question to each
player, in player order.

An answer locks all choices for that turn. A correct answer earns one point.
Feedback appears immediately and reveals the correct choice after a mistake.
Players advance when they are ready to pass the device. After the last answer,
the results show the winner or list the tied players alongside the final scores.
Starting a new round returns to setup with the previous selections.

## Code and state

`manifest.mjs` supplies the playable demo's library copy and sets `demo: true`
so the library marks the card as a demo and renders it in the separate demo
games section below the main games. `index.html` and `style.css` provide the shared header, appearance
controls, demo badge beside the title, and the Quiz interface. `strings.mjs` holds the Arabic/German labels and question sets.
`app.mjs` keeps the shuffled questions, turn, selected answer, and points in
memory. It uses the shared language preference to translate the current screen in
place. Reloading resets gameplay. Quiz has no save key or synchronization
channel.

## Acceptance checks

- The library card opens this game's URL, which also loads directly.
- Try every age group and a round with each supported player count. Each
  player gets exactly one question from the selected group, without repeats
  in the round.
- Answer correctly and incorrectly. Feedback appears immediately, an answer
  cannot be submitted twice, and the score is awarded exactly once.
- Complete rounds with a single winner and a tie. Start a new round and
  confirm the scores reset and the setup selections remain.
- Switch Arabic/German during setup, after answering, and on the results
  screen. Check direction, labels, questions, feedback, and scores while
  selections, turn, and answer stay in place.
- Play using the keyboard and check the page on a narrow phone in light and
  dark appearance.
- **All games** returns to the library without changing another game's saves.

## Shared navigation

The logo returns to the library. The localized design slider shares the
Studio, Arcade and Index preference without resetting play.

## Change history

- 2026-12-11T21:48:39Z - Created a minimal game-owned specification for the existing
  navigation placeholder; no gameplay or website behavior changed.

- 2026-12-11T22:31:26Z - Replaced the Quiz placeholder with a bilingual local
  demo for two to four players with age-group questions, feedback, scores,
  and results.

- 2026-12-12T19:13:52Z - Marked the manifest with `demo: true`, cleaned up the
  category label, and added the shared bilingual demo badge to the game heading.

- 2026-12-12T23:27:06Z - Added library preview metadata and the shared design selector.

- 2026-12-27T02:58:00Z - Retain playable demo controls and the design slider, removing the preview teaser.

- 2026-12-27T03:04:48Z - Keep the design control stable across languages.

- 2027-01-02T02:57:59Z - Document placement in the separate library demo games section.
