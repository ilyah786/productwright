# Repeatable rendering and compare on Actual Budget

3 December 2026. App: Actual Budget (github.com/actualbudget/actual, MIT), run from its own dev server inside the network sandbox. The raw outputs of these runs are not in the repository.

## 1. Two runs of the same commit

Commit `796e0bce` (main), screens budget and accounts, widths 390 and 1440, light theme, default text. Each row is two fresh runs; the second is compared with the first. "New" should be zero.

| Measures switched on | Findings | Marked new | Errors (as the checkers say) | New errors |
|---|---|---|---|---|
| None | 6,559 | 1,656 (25.3%) | 627 | 169 (27.0%) |
| Outside requests refused at once | 6,455 | 1,394 (21.6%) | 628 | 138 (22.0%) |
| + clock frozen at 2026-01-15 12:00 UTC | 6,488 | 1,446 (22.3%) | 618 | 133 (21.5%) |
| + `Math.random` and `crypto` seeded, in the page and in its workers | 6,533 | **0 (0.00%)** | 623 | **0** |

- Stored data was already fixed before the first row: every capture starts in a fresh browser context.
- The network and the clock made no real difference. The difference between 21.6% and 25.3% is inside the run-to-run spread of the random data.
- The seed did all of it. The demo budget is generated in a web worker with random amounts and ids, so the seed had to reach the worker before its first line ran. The runner does that by putting its script in front of the worker's file.
- One pair of runs per row. The zero held again in the five comparisons below (two clean changes gave 0 and 2 new findings out of 7,896).

Command: `run … --repeatable` (or `--block-outside`, `--freeze-time <date>`, `--seed <n>` one at a time).

## 2. Fixed commit as base, its buggy parent as head

All runs with `--repeatable`. "New errors" are new findings that a checker calls an error, from any rule; they are what fails a compare run. Every one was read by hand.

| Pull request | Screens × widths | Findings in head | New | New errors | True, right reason | False |
|---|---|---|---|---|---|---|
| 9511, zero amounts too faint | budget × 390, 1440 | 3,129 | 26 | 26 | **26** | 0 |
| 9673, theme colours under contrast targets | budget, accounts, schedules × 390, 1440 | 7,200 | 43 | 34 | **34** | 0 |
| 9497, manage pages squeezed at 520 to 700 px | payees, rules, schedules, tags × 520, 600, 700 | 13,376 | 117 | 45 | **29**, and 1 on the right element for the wrong reason | 15 |
| 9541, clean | budget, accounts, reports × 390, 1440 | 7,896 | 0 | **0** | | |
| 9648, clean | budget, accounts, reports × 390, 1440 | 7,896 | 2 | **0** | | |

Target met on the letter: zero new errors on both clean changes. It proves little: both changes touch custom-report logic only, which none of the checked screens opens, so these are two more same-picture pairs (a point made by an independent review of these runs). The one change that moved layout, 9497, gave 15 false new errors out of 45.

The hand-check:

- **9511.** All 26 are the zero amounts at 1.13:1 to 1.19:1 contrast, on the budget table at both widths. The first comparison gave only 16, all from Layout Inspector, and only because that checker called the fixed commit's 4.1:1 a warning. Axe-core and renderlint flag the same cells as errors in both commits, so their 18 findings were "present": a fault that got much worse on an element already flagged was passing. The independent review of these runs found this. Compare now treats a finding as new when its measured value is much farther from the threshold than in the base; that brought in axe-core's 10. Renderlint's 8 carry no measured value and are still "present".
- **9673.** All 34 are three colours the fix raised in the light theme: the mobile navigation labels (2.61:1), "Due" (2.9:1) and "Missed" (3.74:1). The fixed commit has none of them. Checked against the colour table in the change itself.
- **9497.** 30 are on the squeezed "Add new rule", "Add new tag" and "Add new schedule" button: overlap of up to 109×28 px, the button under the search box, the column crushed. One of the 30 is a contrast finding on that button, which is the right element for the wrong reason. The other 15 are false. The fix makes the header one row taller, so the list below sits 36 px lower. About 5 of the 15 are a different table row cut by the bottom edge of the list; about 10 are rows that slid under the "Take the tour" notice or the sticky header, or label collisions (the count of that review). The same faults exist in both commits on other rows.
- The payees screen gave no new error for 9497, though the change touches it.

What the 15 false ones say about the finding id: it survives a wrapper and a move, but a rule that fires on "whichever row is under the notice or at the scroll edge" lands on a different element each time the page above changes height. The demo also never dismisses the app's welcome notice, which covers rows.

## 3. First tries that failed, and what they showed

- The first base run for 9511 failed: the app's welcome screen did not appear within two minutes on a cold server. The tool reported a gap, marked every head finding new and failed the run. It did not pass quietly. The rerun worked.
- Plain runs of every commit exit 1, because Actual Budget has accessibility errors from rules that may fail a run alone (missing button names, contrast), under the list of such rules in use at the time; the list is provisional. On a real app a plain run is therefore always red, and compare is the only usable mode.

## 4. What not to trust

- Zero percent rests on three same-picture pairs (0, 0 and 2 new findings). Layout-shift values still move a little between runs (0.1312 to 0.1348).
- Not seeded or fixed: shared workers and service workers, time zone and locale, `Intl` and `Temporal`. Every page and worker gets the same random sequence, restarted on each navigation. A worker the seed could not reach in time is now a coverage gap; that path has only been seen on the test fixture.
- A fault that gets worse on an element already flagged is caught only when the checker gives a measured value.

- One app, five changes, one person reading the findings.
- The same seed was used for both commits. If a change alters how many random numbers the app draws while it builds its data, the two commits get different data and everything looks new. It did not happen in these five.
- The seed makes the demo data repeatable; it does not make it realistic. A fault that needs a long name or a large amount will not show unless the seed happens to produce one.
- A frozen clock can hang code that waits for the date to move. It did not here.
- Three of the checkers are warnings in a plain run. Compare mode is where they count, and only these five comparisons have tested that.
