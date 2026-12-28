# Evidence

The numbers of the results on the test set and of the comparison on real changes are listed here, each with the file it comes from. Earlier runs on open-source apps have their numbers in `runs/README.md` and in `docs/`.

## Folders

| Folder | Holds |
|---|---|
| `failure-summary.md` | What the failure study behind the tool taught, in words only |
| `testset/` | The test set: `README.md`, `cases/`, `src/`, `tools/`, `faults.json`. Its tree at test set commit `c8e7df1`, files only |
| `testset-results/` | `tables.md`, `tables.json`, `candidates.json`, `judgement.json`, `axe-measured.json`, `policy-proposal.md`, `policy-proposal.json`, and the write-up `testset-results-2026-12-08.md` with the method and the limits |
| `runs/` | Runs of the tool on Actual Budget, an open-source app. Its own `README.md` lists its numbers |

## The tool on the test set

Tool commit `b1c9a8a` of this repository, test set commit `c8e7df1` (of the test set's own repository, which is not published; `testset/` holds its files at that commit), 54 cases. Both figures are always given together.

| Number | File |
|---|---|
| By case: 45 of 54 caught, 18 of 54 by an error | `testset-results/tables.json`, checker `tool` |
| By grid: 45 of 54 caught, 19 of 54 by an error | `testset-results/tables.json`, checker `tool+grid` |
| By group, both runs: width 19 of 22, moves on load 9 of 9, contrast, target or name 14 of 17, blank 3 of 6 | `testset-results/tables.json` |
| Fixed pages with an error: 0 of 53, both runs. 1 case not measured (COM-019): its faulty page never stops loading, the tool reports a gap, and the harness then scores neither page of the case | `testset-results/tables.json`; `testset-results/testset-results-2026-12-08.md`, section C |
| Not caught in either run: 8 cases, named | `testset-results/testset-results-2026-12-08.md`, section C |
| Candidates judged: 4,411, of which 3,709 right. Tool by case 220 (188 right), by grid 2,984 (2,584 right) | `testset-results/candidates.json`, `testset-results/judgement.json` |
| Rules that may fail a run alone: 6 at the scored commit; 18 recomputed, provisional | `src/rule-policy.json` at each commit, `testset-results/policy-proposal.json` |

## Fourteen published checkers on the same pages

| Number | File |
|---|---|
| Per configuration (19 rows): caught by group and of 54, caught by an error-level finding, fixed pages with an error-level finding | `testset-results/tables.json` |
| Best single configuration: 28 of 54 | `testset-results/tables.json`, `playwright-layout-inspector+44` |
| axe-core or Lighthouse: 21. The twelve others: 38. The three the tool wraps, each run alone: 34. Any of the fourteen: 47 | `testset-results/tables.json`, `unions` |
| Caught by the tool and by no checker: 1 case. By a checker and not the tool: 3. By nothing: 6 | `testset-results/testset-results-2026-12-08.md`, section C |
| axe-core rules measured on each of the 108 pages | `testset-results/axe-measured.json` |
| Versions and licences of the fourteen | `harness/README.md` in the repository |

## Comparison on real changes

Eight merged changes in two open-source apps, Actual Budget and Apache Superset. Runs of 4 December 2026. The run outputs are not in this repository; the numbers are in the write-up.

| Number | File |
|---|---|
| Runs: each change captured 4 times; 32 runs kept, 2 taken again | `docs/round-eight.md`, section 1 |
| The same commit twice: no difference in 15 of 16 pairs; 220 texts differ in the sixteenth | `docs/round-eight.md`, section 2 |
| The six fixes read in reverse: `compare` fails 5 of 6 for the right reason (3 of 3 and 2 of 3); `verify` with the blind files fails 6 of 6 | `docs/round-eight.md`, section 4 |
| Per change in reverse: elements worsened and new errors (7 and 30; 16 and 35; 21 and 34; 30 and 145; 5 and 10; one not caught) | `docs/round-eight.md`, section 4 |
| The eight changes read forwards: 6 of 8 pass `compare` with no expectation file; 6 of 8 pass `verify` outright (4 of 5 and 2 of 3) | `docs/round-eight.md`, section 4 |
| The accepted error: at 700 px a list 18 px shorter (437 px to 419 px) | `docs/round-eight.md`, section 4; `demo/actual-budget/expect-blind-3/accepted-after-review/9497.json` |
| The change whose description and result disagree: 2 of 4 blind lines not met; a list 76 px shorter (114 px to 38 px), its items 38 px higher | `docs/round-eight.md`, section 4; `demo/superset/expect-blind-2/46830.json` |
| Blind lines: 19 in 8 files; 17 met forwards and failing in reverse; 2 failing forwards | `docs/round-eight.md`, section 4; `demo/actual-budget/expect-blind-3/`, `demo/superset/expect-blind-2/` |
| Lock times of the blind files | `docs/round-eight.md`, section 6; the `.lock.json` files beside the blind files |

## Not published

- The failure study and its log, and any score from the pages that were withdrawn.
- No result for the tool with the 18-rule list: it has not been run on the test set.
- The checkers' raw result files per page, the tool's captures and the run logs.
- The run outputs of the comparison on real changes.

## Notes

- The test set's `README.md` names a file `handoff/axe-measured.json`. That folder is not published. The measured rules are in `evidence/testset-results/`, in the file `axe-measured.json`, written by the harness.
- The case ids (ADM, COM, RUN with a number) are only labels: they come from the private failure log.

## Limits

They are in `testset-results/testset-results-2026-12-08.md` and in `docs/round-eight.md`. The main ones: the reviewers were AI sessions and rendered no page; the rule list is computed from the same pages the tool is scored on; there is one test set; the comparison is on two apps and eight changes.
