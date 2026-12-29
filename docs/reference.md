# Reference

What the verdicts mean, every command, and the files the tool reads and writes. Start with the [README](../README.md); how each verdict is decided is in [`compare-verify.md`](compare-verify.md).

## What the verdicts mean

Per element: `changed`, `moved` (displaced with its neighbours by the same amount), `worsened`, `appeared`, `gone`.

`compare` fails on a worsened element, on a control that went (an interactive element with a name that is no longer there), on a new finding that a checker calls an error, and on any coverage gap.

`verify` fails on a change that was not applied, an expectation that names nothing before the change (an expectation error, counted apart), a side effect that made something worse, a control that went without being asked to, a new error finding, a client that was not checked, and any coverage gap. `--strict` fails on any side effect, on any line that names more than 0.3 of a screen's elements, and on a screen where all the lines together name more than that.

Only an element that moved is a consequence of an asked change. A change in size, colour, text or visibility on an element the expect file does not name is a side effect. A new error on an element the change was meant to affect fails too, and says so; the expect file can accept it with an `accept` line (rule, element, screens, reason), and an accepted error is still printed on every run.

When under half of the texts on a screen are found in both runs and under 0.7 of its elements can be paired, the screen was replaced: both commands report the gap "screen replaced, comparison not meaningful" for it. These limits are provisional (they rest on one replaced page) and the output says so. A gap fails the run.

How "worse", "moved" and "consequence" are decided, and what they miss: [`compare-verify.md`](compare-verify.md).

## Commands

| Command | Does |
|---|---|
| `run --url <address>` | Check one page across the grid |
| `run --screens screens.json --base-url <origin>` | Check every screen in a map (`--only a,b` for some) |
| `run --testset <folder>` | Check a folder of pairs of pages, such as `evidence/testset` |
| `diff --screens screens.json --base-url <origin> --base <git ref>` | Check only the screens a change touches |
| `compare --base … --head … --out …` | Compare two saved runs element by element |
| `check --expect … --before <run folder>` | List what each line of an expect file names on the run before the change; a line that names nothing is an expectation error |
| `verify --expect … --base … --head … --out …` | Sort every difference against the stated intent |
| `select --screens screens.json --base <ref>` | List the screens a change touches, opening nothing |
| `map --root <app folder>` | Build a screen map for a routed web app |
| `validate <file>…` | Check a file against its schema |

All through `node src/cli.ts`. `node src/cli.ts help` lists every option.

Useful options: `--widths 320,390,768,1440`, `--text default,largest`, `--themes light,dark`, `--checkers a,b`, `--setup <module>` (steps on each page before capture: sign in, open a file), `--repeatable` (or `--freeze-time`, `--seed`, `--block-outside` one at a time), `--show-warnings`.

`scripts/sandboxed.sh <command>` runs a command with outbound network closed. Use it for every browser run.

## Gaps: what makes a run fail without a finding

- a screen that was selected and has no address, or could not be opened;
- a screen that still shows a loading indicator and almost no text after the wait;
- a screen that landed on another address than the one asked for;
- the browser did not give the width, text size or theme asked for;
- a checker threw;
- a worker that started without the fixed clock and seed (listed under `run.unseededWorkers`);
- two runs that cannot be compared (different checkers, thresholds, seed), or have no saved captures;
- a change that selects no screen (`diff`), unless `--allow-empty`.

## Formats

| File | Schema | Holds |
|---|---|---|
| `captures/<screen>/<state>-<conditions>.json` | `capture/0.2` | What was measured on one screen under one set of conditions |
| `findings.json` | `findings/0.3` | Checker findings, coverage, gaps, the verdict per client |
| `diff.json` | `diff/0.1` | Every element that differs between two runs, with its verdict |
| `verify.json` | `verify/0.2` | Every difference sorted against the expect file |
| expect file | `expect/0.2` | The intended change |
| workspace file | `workspace/0.1` | The repositories of a product, the client each one is, and its named elements |

Design notes: [`design-formats.md`](design-formats.md), [`design-clients.md`](design-clients.md).

## Checkers

The tool's own rules, plus three wrapped checkers. Licences of every dependency: [`LICENCES.md`](../LICENCES.md).

| Checker | Version | Licence |
|---|---|---|
| record-rules (this tool) | 0.1.0 | MIT |
| axe-core | 4.13.0 | MPL-2.0 |
| @spelech/playwright-layout-inspector | 1.0.0 | MIT |
| @yitec/renderlint | 0.2.0 | MIT |

In a plain run only a rule that is clean on the fixed pages of the test set and has a catch there raises an error (`src/rule-policy.json`, computed by `harness/policy-proposal.mjs`). Every other rule counts only in a comparison, when its finding is new. **The list is provisional**: it was computed on 8 December 2026 from one test set of 54 cases, the same one the tool is scored on.

## Layout

How the parts work together, with a diagram: [`architecture.md`](architecture.md).

| Path | Holds |
|---|---|
| `src/constants.ts` | The name, version, schema versions, grid and thresholds |
| `src/capture.ts`, `src/runner.ts`, `src/repeat.ts` | Capture, the run, repeatable rendering |
| `src/diff.ts`, `src/rundiff.ts`, `src/compare.ts` | Compare on measured values; findings placed on elements |
| `src/verify.ts`, `src/check.ts` | Expect, workspace, verify; check an expect file against one run |
| `src/checkers/` | The plug-in interface and its four users |
| `src/screens.ts` | Screen map and selection from a diff |
| `schemas/`, `samples/` | The formats |
| `test/` | Tests, with their fixture pages |
| `harness/` | The scripts that score the tool and fourteen published checkers on the test set |
| `demo/` | A one-minute demo (`checkout/`); setup steps, drivers and expect files for the runs on Actual Budget and Apache Superset |
| `.github/workflows/` | The checks run on each pull request |
| `scripts/build.ts` | Writes `dist/`, the JavaScript the npm package holds |
| `evidence/` | A short summary of the failure study, the test set, the results on it, and the runs on Actual Budget |
