# Test set results (8 December 2026), rescored at test set commit 2e95142, four cases rerun at c8e7df1

The numbers of sections B and C are in the run files in this folder. The numbers about the first run, the reruns, the colour checks and the reviewers' disagreements come from files that are not published. The scripts that made them are in `harness/` of the tool's repository.
A first run was made at test set commit `78618b3`. Its files are not published; section E compares the two runs.
The commit ids of the test set are those of its own repository, which is not published. The files in `../testset/` are its tree at `c8e7df1`.
Every candidate was judged by AI reviewers, each a separate AI session. No person judged a candidate.

- Test set: commit `2e95142`, 54 cases (width 22, moves on load 9, contrast/target/name 17, blank 6), 108 pages.
- Since `78618b3`: 19 cases have changed pages (a narrow-width block shared by both pages), and every case file's axe fields were replaced by measured ones.
- Rerun on the 19 changed cases only: the tool (by case and by grid) and all fourteen checkers, both pages. The other 35 cases keep the results of the first run.
- Final test set commit: `c8e7df1`. Since `2e95142`: five colour values replaced in ADM-026 (two), COM-206, COM-038 and COM-129, in the pages and their sources; nothing else. Section F reports it.
- Tool: commit `b1c9a8a` of its repository, from a clean checkout of it.
- All browser runs: network closed.

## Checks of 2e95142 before scoring

| Check | Result |
|---|---|
| The set's own check | 54 of 54 pass |
| The set's lint of every fixed page at 320, 390, 768 and 1440 px | Nothing on any of the 54 fixed pages at any of the four widths |
| Review of the diff `78618b3..2e95142` against the product | Pass. All 19 changed cases clean; the case files differ only in `axeRules` and `axeRulesOnFixed`; no path, address, product name or secret added |
| Colour check on the pages | 302 colours, none new since `78618b3`. Against the product's web and iOS files: 4 exact matches, all black or white |
| Colour check, wider (the product's Android files and its design documents) | 5 exact matches that are not grey, in ADM-026 (two), COM-206, COM-038 and COM-129. All five were replaced afterwards (section F). The old values are not given here |

## B. axe-core on every page

- axe-core 4.13.0, rerun on the 19 changed cases after the layout changes; none errored.
- On all 54 cases the measured rules equal the case file: `axeRules` is the set of rules reported on the bug page and not on the fixed page, and `axeRulesOnFixed` the set reported on the fixed page. No case differs.

## C. Catches

A candidate is a finding on the bug page with no finding of the same rule and target on the fixed page.
A case is caught only when a reviewer judged a candidate to be there for the right reason.
4,411 candidates; 3,709 were judged right. Every candidate identical to one of the first run keeps that run's verdict (4,116: all 2,567 of the 35 unchanged cases and 1,549 of the 19 changed ones). The 295 candidates that are new were judged by three new reviewers (one for the checkers, one for each run of the tool). 146 of the kept verdicts, all in ADM-020, were then settled by a third reviewer (see Limits).

### The tool at b1c9a8a

The headline, always both figures together: **45 of 54 caught, 18 of 54 by an error** (by case); 45 of 54 caught, 19 of 54 by an error (by grid).
Only an error fails a run alone; the other 27 (by case) are caught by a warning or a note.

| Run | Width (22) | Moves (9) | Contrast, target, name (17) | Blank (6) | Caught, and by an error (of 54) | Fixed pages with an error | Not measured |
|---|---|---|---|---|---|---|---|
| By case (each pair once, at its own width and theme) | 19 | 9 | 14 | 3 | 45 caught, 18 by an error | 0 of 53 | COM-019 |
| By grid (4 widths x 2 text sizes x 2 themes) | 19 | 9 | 14 | 3 | 45 caught, 19 by an error | 0 of 53 | COM-019 |

- Candidates: by case 220 (188 right); by grid 2,984 (2,584 right).
- Not caught, by either run: ADM-089, COM-050, COM-051, COM-124, COM-125, COM-200, COM-217, RUN-067. COM-019 is not measured.
- COM-019: the bug page never stops loading. The tool reports that as a gap at every condition the page was opened under (1 by case, 16 by grid), which fails a run, and gives no finding. A gap is not counted as a catch here. The tool reported no gap on the fixed page. The harness takes a condition with a gap out of both pages of a case, so the fixed page is not scored either: that is why the fixed pages number 53. In `candidates.json` both pages of the case are listed under `errored` for the tool, each with the gap of the bug page.
- None of the 53 fixed pages that were scored has an error in either run. The two of the first run are gone: ADM-038's fixed page no longer gives `renderlint/contrast` at 320 and 390 px, and COM-141's no longer gives `record-rules/layout-shift` at 320 px.
- ADM-038, first run, fixed page at 320 and 390 px: the tool flagged the right element for the wrong reason. Its error was low contrast on a button that was in fact fully covered by a panel (the capture counted 5 of 5 sample points covered). A wrapped checker's occlusion rule did report the cover, as a warning under the six-rule list. No rule of the tool's own turns the cover counts into a finding in a plain run (`docs/known-limits.md`, row 72).
- Caught by an error in the grid and not by case: COM-114 (the shift passes the limit only at 320 and 390 px).

### Fourteen published checkers, same pages, same rule for a catch

| Checker (configuration) | Width | Moves | C/T/N | Blank | Caught (54) | by an error-level finding | Fixed pages with an error-level finding |
|---|---|---|---|---|---|---|---|
| axe-core 4.13.0 | 0 | 0 | 11 | 0 | 11 | 11 | 44 |
| axe-core, target-size on | 0 | 0 | 12 | 0 | 12 | 12 | 44 |
| Lighthouse 13.4.0 | 0 | 9 | 11 | 0 | 20 | 19 | 40 |
| Playwright Layout Inspector 1.0.0 | 16 | 0 | 10 | 1 | 27 | 21 | 5 |
| Playwright Layout Inspector, 44 px | 16 | 0 | 11 | 1 | 28 | 21 | 5 |
| renderlint 0.2.0 | 13 | 0 | 10 | 1 | 24 | 24 | 3 |
| renderlint, 44 px | 13 | 0 | 10 | 1 | 24 | 24 | 3 |
| renderlint command line | 13 | 0 | 10 | 2 | 25 | 23 | 1 |
| layout-inspector | 14 | 0 | 3 | 1 | 18 | 9 | 0 |
| ViewLint 1.0.0, all rules | 11 | 0 | 5 | 1 | 17 | 9 | 3 |
| ViewLint 1.0.0, recommended | 8 | 0 | 5 | 1 | 14 | 9 | 3 |
| IBM Equal Access 4.0.35 | 1 | 0 | 13 | 2 | 16 | 12 | 43 |
| Siteimprove Alfa 0.120.0 | 0 | 0 | 14 | 0 | 14 | 14 | 43 |
| QualWeb 0.9.5 | 0 | 0 | 13 | 0 | 13 | 13 | 54 |
| ViewProbe 0.2.0 | 10 | 0 | 3 | 0 | 13 | 10 | 3 |
| rlint 0.6.0 | 10 | 0 | 2 | 1 | 13 | 8 | 0 |
| responsive-audit | 9 | 0 | 3 | 0 | 12 | 6 | 2 |
| HTML_CodeSniffer 2.5.1 | 0 | 0 | 7 | 0 | 7 | 7 | 12 |
| Viewport Sentinel 0.2.0 | 6 | 0 | 0 | 0 | 6 | 6 | 2 |
| axe-core or Lighthouse | 0 | 9 | 12 | 0 | 21 | | |
| The twelve others, any of them | 20 | 0 | 16 | 2 | 38 | | |
| The three the tool wraps, run alone (axe-core, Playwright Layout Inspector, renderlint) | 18 | 0 | 14 | 2 | 34 | | |
| Any of the fourteen | 20 | 9 | 16 | 2 | 47 | | |

- The tool catches one case no checker does (COM-036). The checkers catch three the tool does not (ADM-089, COM-125, COM-200).
- Caught by nothing: COM-019, COM-050, COM-051, COM-124, COM-217, RUN-067.
- HTML_CodeSniffer crashed on both pages of COM-125 (its own code); that case is not measured for it.
- "Error-level" is each checker's own word, listed in `harness/checkers.mjs`; for two checkers with no such word the mapping is the harness builder's choice.

### Rule policy, recomputed once and applied (provisional)

Rule: no native error on any fixed page in the two runs, and at least one case caught for the right reason by a native error.

| | Rules |
|---|---|
| In the tool at `b1c9a8a` (6, from the withdrawn pages) | axe-core/aria-prohibited-attr, axe-core/color-contrast, playwright-layout-inspector/contrast, record-rules/layout-shift, renderlint/contrast, renderlint/invisible-content |
| Kept (6) | all six |
| Added (12) | axe-core/link-name, playwright-layout-inspector/occlusion, playwright-layout-inspector/touchTarget, playwright-layout-inspector/viewportFit, record-rules/clipped-line, record-rules/not-settled, renderlint/content-overflow, renderlint/text-clipped, renderlint/text-overflow, renderlint/text-overlap, renderlint/unreachable-content, renderlint/viewport-overflow |
| Dropped | none |

- Against the proposal from the first run (keep 4, drop 2, add 7): the two it would have dropped stay, because the two fixed pages no longer give an error; five more rules qualify, because the fixed pages no longer scroll sideways at 320 and 390 px.
- Applied in `src/rule-policy.json` at a later commit of the tool's repository, still marked provisional. The scores in this file are of the tool at `b1c9a8a`, with the six-rule list.
- Not measured: the tool with the 18-rule list has not been run on the set.

## D. Not published

This section compared these numbers with scores from an earlier set of pages that has been withdrawn. No score from those pages is published.

## E. First run (78618b3) against this run (2e95142)

No headline number moved. The tool: 45 of 54 caught, 18 of 54 by an error (by case), and 45 of 54 caught, 19 of 54 by an error (by grid), in both runs. One number moved: fixed pages with an error in the grid run, 2 before, 0 now.

Every row of the checker table is the same in both runs but one: rlint now catches ADM-020 (width 9 to 10, caught 12 to 13, by an error-level finding 7 to 8), after the third reviewer's verdicts. Fixed pages with an error-level finding are the same for every checker.

The 19 changed cases. "E" caught by an error, "c" caught by a warning or a note, "-" not caught. The last column counts how many of the fourteen checkers caught the case.

| Case | Tool by case, before / now | Tool by grid, before / now | Checkers of 14, before / now |
|---|---|---|---|
| ADM-020 | c / c | c / c | 5 / 6 |
| ADM-026 | E / E | E / E | 9 / 9 |
| ADM-031 | c / c | c / c | 3 / 3 |
| ADM-038 | E / E | E / E | 9 / 9 |
| ADM-089 | - / - | - / - | 1 / 1 |
| ADM-126b | c / c | c / c | 3 / 3 |
| COM-032 | E / E | E / E | 2 / 2 |
| COM-035 | c / c | c / c | 1 / 1 |
| COM-036 | c / c | c / c | 0 / 0 |
| COM-114 | c / c | E / E | 1 / 1 |
| COM-127 | E / E | E / E | 5 / 5 |
| COM-129 | E / E | E / E | 1 / 1 |
| COM-139 | E / E | E / E | 1 / 1 |
| COM-141 | E / E | E / E | 1 / 1 |
| COM-144 | E / E | E / E | 5 / 5 |
| COM-181 | c / c | c / c | 4 / 4 |
| COM-200 | - / - | - / - | 3 / 3 |
| COM-206 | E / E | E / E | 1 / 1 |
| COM-207 | E / E | E / E | 8 / 8 |

| | Before | Now |
|---|---|---|
| Candidates, all | 4,403 (3,576 right) | 4,411 (3,709 right) |
| Candidates, tool by case | 220 (190 right) | 220 (188 right) |
| Candidates, tool by grid | 2,976 (2,452 right) | 2,984 (2,584 right) |
| Fixed pages with an error, tool by case | 0 | 0 |
| Fixed pages with an error, tool by grid | 2 (ADM-038, COM-141) | 0 |
| axe rules measured against the case files | 9 the same, 45 different | 54 the same |
| Rule policy these runs give | keep 4, drop 2, add 7 (11 rules) | keep 6, add 12 (18 rules) |

## F. Colours replaced (2e95142 to c8e7df1)

| Check | Result |
|---|---|
| Diff of the pages | 12 files (8 pages, 4 sources). Every changed line changes one of the five colour values and nothing else |
| New values | ADM-026 border `#d6cdbb`, ADM-026 content area `#f4efe6` (the value at `803c0e5` was changed again in `c8e7df1`), COM-206 `#d4a03c`, COM-038 `#e6e9ee`, COM-129 `#f5f6f8` |
| Against the product: tracked files of the web, admin, API and native app repositories, the design documents, the marketing folder and the built CSS; hex, 0x and rgb forms | Four values: no match. `#f4efe6`: one match, as `rgb(244 239 230)`, a single step of a generated colour gradient in a test file. Not a palette entry, not in a design document |
| Own check, four cases | 4 of 4 pass; lint at 320, 390, 768 and 1440 px: nothing on the 4 fixed pages |
| Rerun at tool commit `b1c9a8a`: fourteen checkers (all 19 configurations), tool by case and by grid, both pages | 0 pages errored |
| Measured axe rules | File identical to the one at `2e95142` |
| Candidates | 4,411, as before. 4,394 identical (checker, case, rule, target, message). 17 differ only in the measured layout shift in the message (COM-129, the tool's layout-shift rule, 1 by case and 16 by grid; all still over the limit, all still errors); they keep their verdict |
| Tables | `tables.json` and `tables.md` byte-identical to those at `2e95142`. No cell moved |
| Rule policy proposal | Byte-identical: 18 rules |

## Limits

- The three new reviewers judged all 1,844 candidates of the 19 changed cases, though only the 295 new ones use their verdict. On the 1,549 that are identical to a candidate of the first run they gave the first run's verdict 1,403 times and the other verdict 146 times, all 146 in one case, ADM-020 (whether a card that sticks out of its pane "collides with", "overflows" or "is covered by" its neighbours). A third reviewer, shown neither verdict, settled the 146: 36 right, 110 not (39 differ from the kept verdict). Result: rlint catches ADM-020 (13 of 54, not 12); no catch figure of the tool, no union row and no rule of the policy list changes.
- The reviewers read the fault line, the two pages' source and the findings. They rendered no page.
- First run: two reviewers disagreed on 3 of 99 rule-and-case pairs that the tool and a wrapped checker share. The two reviewers of the tool's runs agreed with each other; the checker's 6 candidates were set to their verdict (4 candidates' notes in `judgement.json` are marked "Reconciled").
- The tool's target in the harness is the element's label, not a selector. Two elements with one label can hide a candidate (the tool then looks worse).
- "By an error" for the tool is the plain-run severity under the six-rule list of commit `b1c9a8a`.
- Checkers that open the address themselves were not given the case's theme (Lighthouse, QualWeb, renderlint's command line, layout-inspector, ViewProbe, responsive-audit). No page of the set has a theme rule.
- Three checkers came from GitHub at pinned commits, not the npm registry (Viewport Sentinel, layout-inspector, responsive-audit), and two Python packages from PyPI.
- Lighthouse was run with two audits skipped (`bf-cache`, `document-latency-insight`); both judge how the harness served the page.
- All runs here used one build of Chromium 151, kept in a folder of its own.
