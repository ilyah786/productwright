# Results on the test set

The tool and fourteen published checkers on the 54 cases of `../testset/`. The write-up, with the method and the limits, is `testset-results-2026-12-08.md`.

| File | Holds |
|---|---|
| `testset-results-2026-12-08.md` | The write-up: the checks before scoring, the catches, the rule policy, the reruns, the limits |
| `tables.md`, `tables.json` | Catches per checker configuration and for the tool (by case and by grid), by group, by an error-level finding, and fixed pages with an error-level finding; the unions |
| `candidates.json` | Every candidate: checker, case, rule, target, severity and message |
| `judgement.json` | Each candidate's verdict, with the reviewer's one-line reason |
| `axe-measured.json` | The axe-core rules measured on both pages of every case. Its `summary` compares every rule reported on the faulty page with the case file's list, and so counts 44 cases as different; all 44 differ only by rules that are also reported on the fixed page. The write-up's section B compares the rules reported on the faulty page and not on the fixed page, and by that all 54 are the same |
| `policy-proposal.md`, `policy-proposal.json` | Per rule: findings and errors on fixed pages, cases caught, and whether the rule meets the condition to fail a run alone |

The test set commits named in these files (`c8e7df1`, `2e95142`, `78618b3`, `803c0e5`) are commits of the test set's own repository, which is not published. `../testset/` holds its files at `c8e7df1`.

Every verdict in `judgement.json` was given by an AI reviewer. No person judged a candidate. The `reviewer` field names the file or the reviewer a verdict came from; those files are not published.

In `candidates.json`, a local folder in two error messages of one checker is replaced by `<tools>`. Nothing else in these files was changed. `judgement.json` holds the reviewers' verdicts, merged into one file; the other files were written by the scripts in `harness/`.

Not here: the checkers' raw result files per page, the tool's captures and the run logs.
