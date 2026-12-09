# Runs on Actual Budget

Every run here is on [Actual Budget](https://github.com/actualbudget/actual) (MIT), an open-source budgeting app, with its demo budget. Each commit was built locally and opened in Chromium with outbound network closed before the first page load, the clock fixed and randomness seeded. Changes are named by their pull-request number in that project.

This file was written fresh on 3 December 2026 from the totals in the JSON files beside it. The numbers in sections 3 to 5 are from the rules as they stand now; the captures are the ones saved for the first compare and verify results (`round-three.json`) and no browser was opened to recompute them.

| File | Holds |
|---|---|
| `round-three.json` | The six changes: commits, screens, widths, and the first compare and verify results |
| `round-four.json` | The same captures under the three rule changes of 3 December 2026 (consequences, replaced screens, accept lines), with the match rates of every capture pair |
| `round-five.json` | The same captures under the present rules, with the first two sets of expect files |
| `verify/<number>.json` | Full verify output, expect files corrected after runs (`demo/actual-budget/expect/`) |
| `verify-blind/<number>.json` | Full verify output, expect files written blind (`demo/actual-budget/expect-blind/`) |
| `verify-blind-2/<number>.json` | Full verify output, second blind set, written with `check` (`demo/actual-budget/expect-blind-2/`); and the 9497 file with one accept line added afterwards, with its output |
| `verify-blind-2-reverse/<number>.json` | The second blind set with base and head swapped, for the three faulty changes |
| `judge/` | Briefs and answers of the agent judge (section 6) |

## 1. The same commit twice

Two screens, two widths, the same commit captured twice. "Marked new" is the share of findings in the second run that the comparison did not find in the first.

| Switched on | Marked new |
|---|---|
| Nothing | 25.3% |
| Outside requests refused | 21.6% |
| + clock frozen | 22.3% |
| + randomness seeded, in the page and its workers | 0.00% (0 of 6,533) |

## 2. The changes

| Number | Kind | Screens | Widths |
|---|---|---|---|
| 9497 | fix: search box covered the add button on the manage pages | payees, rules, schedules, tags | 520, 600, 700 |
| 9511 | fix: zero amounts too faint | budget | 390, 1440 |
| 9673 | fix: text colours under contrast targets | budget, accounts, schedules | 390, 1440 |
| 9002 | clean, moves layout | schedules, accounts | 390, 1440 |
| 8802 | clean, adds a button to the title bar | budget, accounts, payees | 700, 1440 |
| 9509 | clean, replaces a whole page | tags | 390 |

## 3. Fixing changes read backwards (`compare`)

The fixed commit is the base and its buggy parent is the head, so the fault reads as a regression. No expect file, no model.

| Number | New errors | On the fault | Right element, wrong reason | On another element | Worsened elements |
|---|---|---|---|---|---|
| 9497 | 30 | 29 | 1 | 0 | 7 |
| 9511 | 35 | 35 | 0 | 0 | 16 |
| 9673 | 34 | 34 | 0 | 0 | 21 |

"On the fault" was judged by the author reading each error by rule and element; a reviewer read the 30 of 9497 again. Nobody opened them one by one in the app.

## 4. Every change read forwards (`verify`), with two sets of expect files

**Corrected after runs**: the files in `demo/actual-budget/expect/`. Their author read run output and corrected them, the 9497 file three times. **Blind**: the files in `demo/actual-budget/expect-blind/`, written by a separate session from each change's commit message, release note, pull-request description and source diff. That session saw no run output and no document of the tool beyond its brief (kept in that folder) and the expect schema; its files were not edited. The description and diff files it was given are public text of the Actual Budget project and are not copied here. It reports that some matchers rest on what it remembered of the app's code.

| Number | | Verdict | Expectations met | As asked | Consequences | Side effects | In lines | Made something worse | New errors |
|---|---|---|---|---|---|---|---|---|---|
| 9497 | corrected | **fail** | 2 of 2 | 8 | 355 | 53 | 31 | 0 | 1 |
| | blind | **fail** | 2 of 2 | 16 | 359 | 41 | 20 | 0 | 1 |
| 9511 | corrected | pass | 1 of 1 | 16 | 0 | 38 | 1 | 0 | 0 |
| | blind | pass | 2 of 2 | 54 | 0 | 0 | 0 | 0 | 0 |
| 9673 | corrected | pass | 3 of 3 | 5 | 0 | 97 | 6 | 0 | 0 |
| | blind | **fail** | 5 of 7 | 102 | 0 | 0 | 0 | 0 | 0 |
| 8802 | corrected | pass | 1 of 1 | 6 | 12 | 66 | 3 | 0 | 0 |
| | blind | **fail** | 0 of 2 | 0 | 0 | 84 | 6 | 0 | 0 |
| 9002 | corrected | pass | 2 of 2 | 2 | 73 | 42 | 6 | 0 | 0 |
| | blind | pass | 1 of 1 | 38 | 73 | 6 | 1 | 0 | 0 |

"In lines" is the number of lines of the grouped side-effect list: side effects that share a property and the same before and after values are one line with a count.

What the two sets show:

- **Blind files fail on three of five changes that are all good.** 9497 fails in both sets on the same new checker error (the shortened list now scrolls inside the page); the corrected set passes only with `expect/9497-accepted.json`, whose accept line was written after seeing the error. 9673 fails because two colour values the blind session expected are not on the captured screens. 8802 fails because it guessed a test id the button does not have.
- **A failed blind expectation is a wrong guess about the page as often as a fault in the change.** Here it was a wrong guess every time. The run does not tell the two apart.
- **Patterns remove side effects by naming them.** The blind 9511 and 9673 files name colour values and regions, and every one of the 38 and 97 side effects becomes "as asked". Whether each was intended, the run cannot say: a pattern asks for what it reaches.
- **Grouping helps where one cause gives one value** (38 in 1 line, 66 in 3) and little where each width gives another amount (53 in 31 lines).
- A side effect that made nothing measurably worse does not fail a run unless `--strict` is given.

## 4b. The second blind set, written with `check`

**Blind 2**: the files in `demo/actual-budget/expect-blind-2/`. A new session wrote them from each change's description, its source diff and the output of `check` on the capture before the change; it was given nothing else. Its notes say where it also drew on memory of the app (two colour values, which it dropped, and one belief about a layout). It ran `check` 13 times and says it also used throwaway lines to learn roles, names and colour values on that capture. The files were locked and not edited. Outputs: `verify-blind-2/`. `BRIEF.md` and `NOTES.md` in that folder are the session's brief and its own notes, word for word. They mention files that are not in this repository: `check.sh` (a one-line wrapper around the `check` command), the description and diff of each change (public text of the Actual Budget project), a copy of `schemas/expect.schema.json`, and an `out/` folder, whose five files are the JSON files beside the brief. The same holds for the brief of the first blind set.

| Number | Verdict | Expectations met | As asked | Consequences | Side effects | In lines | Made something worse | New errors | Expectation errors | Too broad |
|---|---|---|---|---|---|---|---|---|---|---|
| 9497 | **fail** | 4 of 4 | 14 | 355 | 47 | 24 | 0 | 1 | 0 | 0 |
| 9511 | pass | 2 of 2 | 54 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 9673 | pass | 4 of 4 | 62 | 0 | 40 | 1 | 0 | 0 | 0 | 0 |
| 8802 | pass | 1 of 1 | 6 | 12 | 66 | 3 | 0 | 0 | 0 | 0 |
| 9002 | pass | 4 of 4 | 7 | 73 | 37 | 6 | 0 | 0 | 0 | 0 |

- **Four of the five good changes pass; the bar was five.** 9497 meets every expectation and fails on the one new checker error (the shortened list scrolls inside the page). A blind file cannot accept an error that shows only in the comparison.
- **An accept line added afterwards does not let it through either.** The rule accepts an error only on an element the change was meant to affect, and the blind file does not name the list. With the accept line added the run still fails, and the unused accept line is reported as a gap (`verify-blind-2/9497-with-accept-line.expect.json` and its output `9497-with-accept-line.json`; that accept line is itself flagged as too broad, and the file with it).
- The two failures of the first blind set (a colour that is not on the screens, a guessed test id) did not come back.
- No line, and no file taken as a whole, is too broad.

The same files with base and head swapped, for the three faulty changes (outputs: `verify-blind-2-reverse/`):

| Number | Verdict | Side effects that made something worse | New errors | Not applied | Expectation errors |
|---|---|---|---|---|---|
| 9497 | **fail** | 7 | 30 | 1 | 0 |
| 9511 | **fail** | 16 | 35 | 1 | 1 |
| 9673 | **fail** | 21 | 34 | 2 | 2 |

All three fail, and on the regression itself.

## 5. A replaced screen

9509 replaces one page with another. On its capture pair, 0.208 of the texts are found in both runs and 0.461 of the elements pair; every other pair in these runs scores 1.0 and 0.99 or more. The screen is reported as the gap "screen replaced, comparison not meaningful", and the run fails.

The limits (text under 0.5 and paired under 0.7, 10 texts or more) are provisional: they rest on this one page, and the output says so.

Errors from the rules that may fail a run alone (under the list in use at the time; the list is provisional) are still reported for the new page: **36**, all contrast (axe-core 15, renderlint 16, Playwright Layout Inspector 5). 15 of them were already errors on the same element of the old page. 10 named controls of the old page have nothing like them on the new one, and the gap does not list them.

## 6. Agent judge

An agent judge was run with error totals and run verdicts stripped from the findings files; test files, snapshots, notes and images stripped from the patch; and a patch-only arm as a control.

Five cases, three arms, one fresh agent each (15 runs). Each agent saw one case folder and one brief (`judge/BRIEF-*.md`). The answers are in `judge/answers.json`. The case folders the agents read (patch and findings files) are not in the repository, so this section cannot be rerun from it. Numbers are faults named.

| Change | Truth | Patch only | Patch and findings | Patch, findings and measured diff |
|---|---|---|---|---|
| 9497 backwards | "Add new" button under the search box | 1, the fault | 1, the fault | 1, the fault |
| 9511 backwards | zero amounts too faint | 3: the fault under two colour names, and 1 on a dropdown nobody captured | 1, the fault | 2: the fault, and row icons that faded with it |
| 9673 backwards | colours under contrast targets | 9: the fault in 2 entries, and 7 on themes, states or text nobody captured | 3, all the fault | 4: the 3, and status icons that turned a lighter green |
| 9002 forwards | clean | 3 | 0 | 0 |
| 8802 forwards | clean | 0 | 0 | 0 |

What this shows:

- **The patch alone names all three faults.** These patches are small (34 to 145 lines) and change colours or flex rules directly. Naming the fault from them is not hard, so this is still not a strong test of the findings.
- **The patch alone also over-reports.** On the clean change 9002 it named three regressions. Two are the intended size change. One, a gap that goes from 60 px to 16 px on a bank-sync list, may be real: no checked screen opens that list, so nobody knows. On 9673 it listed seven more that the captures cannot confirm or deny, most of them in themes that were not captured.
- **With findings, the answers match the truth on all five.** No false regression on either clean change, although each moved dozens of elements.
- **The measured diff added two things no checker reports**: icons that faded with the text on 9511, and status icons that turned a lighter green on 9673. Both are colour changes on shapes, where compare measures no contrast. They are real differences in the captures; whether the icons are too faint was the agent's own estimate.

What it does not show: one run per cell, so nothing on stability. Same model for every run. The author judged "the fault" by reading the fifteen answers. The agents were told to stay inside their case folder; nothing enforced it. The briefs in `judge/` differ from the ones the agents saw by one removed clause that named a working folder. Five changes from one app.

## 7. Reproduce

Needs Node 22.18 or later, a clone of Actual Budget, and macOS (`scripts/sandboxed.sh` uses `sandbox-exec`). The install step for each commit needs the network; the dev server and the browser then run with it closed.

```bash
git clone https://github.com/actualbudget/actual work/repo
```

One commit (here 9497's parent), from the repository root:

```bash
demo/actual-budget/run-commit.sh work 7aec2de0ff903f921f6de4435085f99fb0df4c1d 5331 out/9497-before --only payees,rules,schedules,tags --widths 520,600,700 --text default --themes light --repeatable
```

The fixed commit the same way, with `2ee836c222104854e0dedb904f940f4a4aca4a22`, another port and `out/9497-after`. Commits, screens and widths of all six changes are in `round-three.json`.

Backwards (the fault reads as a regression):

```bash
node src/cli.ts compare --base out/9497-after/findings.json --head out/9497-before/findings.json --out out/9497-rev
```

Forwards, against the stated intent:

```bash
node src/cli.ts verify --expect demo/actual-budget/expect/9497.json --base out/9497-before/findings.json --head out/9497-after/findings.json --out out/9497-verify
```

Counts can differ by a few findings on another machine: fonts and the Chromium build change sub-pixel sizes.

## 7a. 4 December 2026: a real side effect in a merged change (9497)

On 4 December 2026 all five changes were captured again, with fresh blind expect files that were locked before the run after each change started (`demo/actual-budget/expect-blind-3/`, results in `docs/round-eight.md`). Four pass outright. 9497 fails on one new error, as it did in every earlier run, and this time the error was read against the captures.

**The tool found a real side effect in a merged change.** The fix for the covered add button lets the filter box wrap onto a second row. At 700 px wide on the rules page the list below it becomes 18 px shorter (437 px to 419 px) and then scrolls inside the page. The change's description does not mention it. Nothing is broken by it; whether it is acceptable is for the app's maintainers to say.

The commands in section 7 use expect files in the old format `expect/0.1`, and the outputs in the `verify*/` folders are `verify/0.1`. The tool as it is now refuses the first and does not validate the second: run those commands with the previous commit of this repository, or use the files in `demo/actual-budget/expect-blind-3/`.

The result is recorded as "passed with an accepted error", never as a clean pass: one accept line was added after the first comparison (`demo/actual-budget/expect-blind-3/accepted-after-review/9497.json`), and the output marks it "accepted after review, not named in the expectation". Earlier sections of this file call the same error a consequence of the fix that the checker cannot tell from a fault; that reading was made without measuring the list.

## 8. Limits

- The independent reviews named in the tool's documents and tests were made while it was built. Their full texts are not in this repository.
- `docs/demo-actual-budget.md` and `docs/repeatable-compare.md` report earlier runs (among them 9541 and 9648) whose outputs are not kept here.
- One app, six changes, one machine. The rules for "moved", "consequence" and "replaced" were written after seeing these same changes; this is not a held-out test.
- The three faulty changes are small colour and layout fixes. Nothing here measures logic, state or data faults.
- The corrected expect files were written by the author of the tool. Each blind set was written once, by one model session.
- Three independent reviews of the rules followed the first runs (of side-effect grouping and pattern expectations; of the corrections to them and the `check` command; of the combined share and the simplified "worse" rule). Each found faults that were then corrected with tests. The corrections made after the last one were reviewed on 4 December 2026 (a record not included here). The limits they left open are listed at the end of `docs/compare-verify.md`.
- The second blind session could resolve its lines against the capture before the change, and did so many times. Its files show what a careful author with `check` writes, not a first guess.
