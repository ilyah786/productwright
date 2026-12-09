> Demo on Actual Budget (github.com/actualbudget/actual, MIT), run and hand-checked by a sub-agent on 3 December 2026 with the scripts in `demo/actual-budget/`. Unedited except for folder paths. What it means is in `evidence/runs/README.md`.

# Demo on Actual Budget: what the tool reported, hand-checked (3 Dec 2026)

Everything is observed from saved run outputs unless marked (inferred). Grid: default text, light theme.

## A. Noise floor of compare (same commit 796e0bce run twice, budget+accounts, 390+1440)

| | |
|---|---|
| Findings, run 1 / run 2 | 6458 / 6508 |
| Marked "new" in run 2 | 1466 (22.5%): 35 error, 1429 warning, 2 info |
| True new problems | 0 (same code) |

New by rule (top 10): PLI collision 1302 (warning), PLI occlusion 42, PLI touchTarget 37, PLI contrast 24, renderlint contrast 13 (error), axe color-contrast 12 (error), axe region 10, PLI overflow 9, axe nested-interactive 8 (error), PLI flexBlowout 2. (PLI = Playwright Layout Inspector.)

Why they are new (all 1466 classified by script; about 45 read by hand, including all 35 errors):

| Cause | Count | Errors |
|---|---|---|
| Anchor text holds a random amount ("Ally Savings 4,441.21") | 1070 | 10 |
| Anchor is a transaction row: date + random payee/tag, cut at 40 chars before the amount | 254 | 0 |
| Anchor is a data-testid that embeds a random record id (budget cells) | 50 | 15 |
| Same anchor and rule exist in base, head has more of them (count differs, e.g. anchor "div" 290 vs 333) | 60 | 2 |
| Anchor text not on the base screen at all: a random payee, tag or category ("Online store", "#clothing") | 20 | 6 |
| Anchor present in base under other rules only (random tag "#splurge" now clipped) | 12 | 2 |

So 1070 (73%) are explained by amounts in the anchor; the other 396 are the same demo-data randomness in other forms (rows, ids, payees, tags, row counts). None is a tool timing flake that I could find (inferred for the 60 count cases).

## B. Layout-fix pull requests

| PR | Fault | Caught? (only-before findings) | Best finding | Before-run alone | Verdict |
|---|---|---|---|---|---|
| 9511 | Zero amounts in #e8ecf0 on white | Yes. 678 only-before findings, 19 errors; 18 of the 19 are the fault | axe-core/color-contrast, error, anchor `[data-testid="budget202612!sum-amount-…"]`: "insufficient color contrast of 1.18 (foreground #e8ecf0, background #ffffff)"; renderlint/contrast same elements | Yes: 14 of 17 axe color-contrast errors on budget are the zero amounts (1.13 / 1.18:1) | Caught by an error |
| 9673 | Light-theme colours under target: mobile nav labels, "Due" and "Missed" pills | Yes. 1534 only-before, 67 errors; 18 (9 axe + 9 renderlint) are the fault, plus 15 PLI | axe color-contrast, error, anchor "Transaction": "2.61 (#98a1ae on #ffffff)"; anchor "Due": "2.9 (#b88115 on #fcf088)"; anchor "Missed": "3.74 (#e12d39 on #ffe3e3)". Pills exist in both captures with changed colours | Yes: 9 of 79 axe color-contrast errors (the other 70 are faults the PR did not touch, e.g. #9fb3c8 on white 2.15:1, #627d98 on white 4.28:1) | Caught by an error |
| 9497 | Search box covers the Add button on rules, tags, schedules | Yes. 1848 only-before, 23 errors; 11 are the fault (7 overlap + 4 obscured) | renderlint/element-overlap, error, anchor "Add new rule" @520: "Element overlaps a neighbouring element by 91×28px"; renderlint/obscured-content, error, same anchor: "Text is hidden underneath another element". Also PLI flexBlowout / crushed-flex-column warnings on the same button | Yes: element-overlap before = rules 6, tags 4, schedules 5; 7 of these 15 are the Add button (rules and tags at all 3 widths, schedules at 700). Payees: nothing (it has no Add button) | Caught by an error. Screenshot confirms: only "+" of the button shows |
| 8583 | Summary report card overflows at 390 | No. 0 only-before findings | none | 53 findings, all on the nav bar and spinner | Nothing: the screen did not draw (spinner before and after, also after 45 s extra wait). The tool still listed it as checked with 0 gaps |
| 6100 | Mobile settings scrolls sideways | Not run | none | none | Could not run: "server did not start" |

What the PR author would have seen (base = before, head = after):

| PR | New after fix | Errors / warnings / info | Hand-check of the new errors |
|---|---|---|---|
| 9511 | 677 | 20 / 654 / 3 | 14 = the fixed zero amounts, now 4.08 to 4.28:1 (#627d98), still under 4.5: real, but marked new only because of random ids; 2 = "-3.77" red 4.32:1, old fault, random amount (noise); 3 = PLI "Spent -126.56" 2.02:1, false alarm (colour belongs to the button, its text is dark) and random amount; 1 = obscured budget cell under the welcome toast (noise). Real regressions: 0 |
| 9673 | 1541 | 47 / 1492 / 2 | 8 nested-interactive on account options (old, random amounts); 18 budget contrast 4.08 to 4.32 (old, random); 3 PLI "Spent" (false alarm); 1 obscured (toast); 17 "Deposit / Online store / Split" 2.15:1 (old fault, random payee). Real regressions: 0 |
| 9497 | 1762 | 9 / 1753 / 0 | 4 clipped-line on sidebar balance (false alarm: last row of a scrolling list at the bottom of a 700x490 viewport); 3 clipped-line in a crushed rule cell (old, random rule text); 1 obscured "and" (old); 1 contrast "#entertainment" 1.05:1 (old, random tag). Warnings sampled: 672 PLI overflow "extends 0px beyond viewport" on the hidden sidebar at x = -200 (false alarm); axe region (trivial). Real regressions: 0 |
| 8583 | 0 | 0 / 0 / 0 | Blank screen both sides |
| 6100 | n/a | n/a | n/a |

Screen selection (`select`, on each after-commit map, worktree present):

| PR | Selected | Faulty screen in it | Reason line |
|---|---|---|---|
| 9511 | 69 of 69 | yes | "every screen, because 2 changed file(s) can reach any screen and no screen imports them by name: ../component-library/…/colors.ts, …/CategoryAutocomplete.tsx" |
| 9673 | 69 of 69 | yes | same, for colors.ts and contrastPairs.ts |
| 9497 | 68 of 68 | yes, but not narrowed | "every screen, because 3 changed file(s) can reach any screen…: ManageRules.tsx, common/ManagePage.tsx, payees/ManagePayees.tsx" |
| 8583 | 2 of 58 (summary, summary.id) | yes | "1 changed file(s) are imported by 2 screen(s)". The map gives the route as /summary; the real address is /reports/summary |
| 6100 | 1 of 43 (settings) | yes | "1 changed file(s) are imported by 1 screen(s)" |

## C. Clean pull requests (budget, accounts, reports; 390 + 1440)

| PR | Findings before / after | New | Errors / warnings / info | Top rules among new |
|---|---|---|---|---|
| 9541 | 7778 / 7844 | 1832 | 51 / 1779 / 2 | PLI collision 1587, occlusion 62, touchTarget 44, axe region 25, PLI contrast 21, renderlint obscured-content 11 (error), renderlint contrast 10 (error), PLI overflow 10, axe nested-interactive 8 (error), axe color-contrast 8 (error) |
| 9648 | 7697 / 7844 | 1647 | 54 / 1592 / 1 | PLI collision 1422, occlusion 63, touchTarget 38, PLI contrast 22, renderlint contrast 14 (error), axe color-contrast 13 (error), axe region 13, renderlint obscured-content 11 (error), PLI overflow 10, axe nested-interactive 8 (error) |

The same classifier as in A puts all of them in the random-data classes (9541: 1065 amount, 444 row, 50 id, 106 count, 166 random name, 1 other). Neither PR changes layout; I found no new finding caused by either PR (inferred from the classes plus reading the new errors of 9541).

Hand-check of 20 findings from the 9541 after-run, no compare (seeded random pick, one per rule):

| # | Rule | Sev | Anchor | Message (short) | Verdict | Reason |
|---|---|---|---|---|---|---|
| 1 | renderlint/nested-interactive | error | "December 18, 2026" | button nested inside button | Real | Calendar day Button sits inside the report card's Button (seen in source); 126 findings, one cause |
| 2 | renderlint/contrast | error | "0.00" | 4.28:1, needs 4.5 (#627d98 on #fff) | True but trivial | Zero amount, deliberately subdued, just under AA |
| 3 | PLI/contrast | error | "Budgeted 3,030.00" | Contrast 2.02:1 | False alarm | #9fb3c8 is the button's own colour; its text spans are #102a43 and #272630 |
| 4 | axe/button-name | error | button | no accessible name | Real | Icon-only cell menu button without a label |
| 5 | renderlint/obscured-content | error | "Internet" | hidden under a fixed layer | False alarm | Row of a scrolling list passing under the fixed bottom nav |
| 6 | renderlint/content-overflow | error | button | cut off by overflow:hidden (10px, 7px) | False alarm | Hover-expand control, collapsed to 3px until hover by design |
| 7 | axe/nested-interactive | error | [option] "Ally Savings 3,994.44" | focusable descendants | Real | Listbox option holding a button; a screen-reader fault |
| 8 | renderlint/element-overlap | error | "Close" | overlaps a neighbour by 26×26px | False alarm | Close button of the floating welcome toast |
| 9 | record-rules/layout-shift | error | [listbox] "Off budget accounts" | shift 0.1318, limit 0.1 | True but trivial | Account list moves once when balances arrive; measured on a dev server |
| 10 | record-rules/clipped-line | error | "364,172.23" | cut at the bottom by 17.6px | False alarm | Card cut by the bottom of the viewport; page scrolls |
| 11 | PLI/collision | warning | [data-testid="row"] | collides with next row's cell, 207px² | False alarm | Adjacent table rows share a border |
| 12 | axe/region | warning | [data-testid="payee"] | content not in a landmark | True but trivial | Best-practice rule; 236 findings, one cause |
| 13 | PLI/touchTarget | warning | [data-testid="select"] | 20x30px, needs 24 | True but trivial | Checkbox cell on the desktop table |
| 14 | PLI/occlusion | warning | "Schedules" | 40% of click area occluded | False alarm | Sidebar link is fully visible in the screenshot |
| 15 | renderlint/cramped-control | warning | "November 13, 2026" | controls 2px apart | True but trivial | Calendar day cells in a dashboard thumbnail |
| 16 | PLI/overflow | warning | "Overbudgeted: -22.99" | extends 243px beyond viewport | False alarm | Neighbouring month panel, clipped; page does not scroll sideways |
| 17 | PLI/flexBlowout | warning | [data-testid="row"] | blows out flex container by 5px | False alarm | No visible effect in the screenshot |
| 18 | renderlint/unlabeled-control | warning | button | icon-only button has no name | Real | Same fault as row 4, second checker |
| 19 | PLI/stickyOcclusion | warning | "Open budget menu for Mortgage category" | fixed element occludes button | False alarm | Same as row 5 |
| 20 | PLI/containerOverflow | warning | button | exceeds container by 10px each side | False alarm | Same as row 6 |

Errors: 3 real, 3 true but trivial, 4 false alarms. Warnings: 1 real, 3 true but trivial, 6 false alarms. The 4 real rows are accessibility markup, none is a layout fault.

## D. Totals and timing

| Run | Screens x widths | Findings | Errors | Warnings | Wall s | Median ms per capture |
|---|---|---|---|---|---|---|
| test-master | 2 x 2 | 6458 | 152 | 6300 | 122 | 34640 |
| master-again | 2 x 2 | 6508 | 159 | 6342 | 84 | 15919 |
| 9511-before | 1 x 2 | 3129 | 75 | 3052 | 22 | 21584 |
| 9511-before-r2 | 1 x 2 | 3003 | 120 | 2879 | 21 | 20642 |
| 9511-after | 1 x 2 | 3128 | 88 | 3036 | 21 | 20372 |
| 9673-before | 3 x 2 | 7213 | 279 | 6922 | 83 | 10306 |
| 9673-after | 3 x 2 | 7220 | 259 | 6948 | 85 | 10211 |
| 9497-before | 4 x 3 | 13371 | 163 | 13001 | 76 | 10700 |
| 9497-after | 4 x 3 | 13285 | 149 | 12929 | 82 | 11516 |
| 8583-before | 1 x 1 | 53 | 13 | 39 | 72 | 72061 |
| 8583-after | 1 x 1 | 53 | 13 | 39 | 75 | 74642 |
| 6100-before / after | 1 x 1 | no result | | | | |
| 9541-before | 3 x 2 | 7778 | 481 | 7289 | 84 | 12682 |
| 9541-after | 3 x 2 | 7844 | 455 | 7381 | 79 | 12612 |
| 9648-before | 3 x 2 | 7697 | 478 | 7211 | 77 | 12856 |
| 9648-after | 3 x 2 | 7844 | 486 | 7350 | 76 | 12348 |

Wall time is the tool's own start to finish; install and server start are extra. Each capture's time is almost all page load (the demo budget is created in every fresh browser session). The 14 batch runs took 23 minutes end to end. Disk at the end: checked-out commits 0 (29 GB at peak, all removed), run outputs 179 MB, app clone 2.6 GB, package cache 684 MB.

## Failed, skipped, or not verified

1. PR 6100, both commits: "server did not start". The dev server came up, but the data worker file (packages/loot-core/lib-dist/browser/kcab.worker.dev.js) never appeared within 120 s on this old commit. Tried once, not retried.
2. PR 8583: the summary report never drew (spinner), so the fault could not be tested. The screen map gave the route as /summary; I corrected it to /reports/summary in the run folders' own copy of screens.json. The tool raised no "blank" finding and counted the screen as checked.
3. The tool's severity policy file changed at 08:28:31, during the 9511-after run: Layout Inspector contrast was promoted from warning to error. test-master, master-again and 9511-before used the old policy; 9511-after looks mixed (15 Layout Inspector errors at 390, none at 1440) (inferred); all later runs used the new one. I reran 9511-before as 9511-before-r2 under the new policy: 767 only-before findings, 60 errors, axe zero-amount errors new again (10). Error counts across that boundary are not comparable; axe and renderlint counts are unaffected.
4. Compare cannot hide an old fault on this app: with random demo data, 21 to 28% of every head run is "new" whatever the change. The true catches in B were found by reading the only-before errors, not by the count.
5. For 9511 at 390 the zero-amount findings were matched as "present", because the fixed elements still fail (4.08:1) under the same anchor "0.00".
6. A "Welcome to Actual!" toast sits over the bottom right of every desktop capture and causes some overlap and obscured findings.
7. Eight orphaned build watchers (loot-core vite build, from the two 8583 commits) outlived the demo script's stop, which only ends the port listener. I ended them. No server is listening on 43xx and no process from the scratch folder remains.
8. Check screenshots were taken in fresh sessions, so their amounts differ from the runs; they show layout only.
9. The saved diff for PR 9673 was empty; I read the commit with git instead.
10. Hand-check sizes: about 45 of the 1466 noise findings; all new errors for 9511, 9673, 9497; warnings only sampled.
