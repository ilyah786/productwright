# Productwright

Productwright checks what a code change did to the screens of a web app, by measuring them before and after the change. It opens each screen at several widths, text sizes and themes with the network closed, records every visible element's box, colours, contrast, text, accessible name and how much of it can be seen, and runs four checkers on it. It then compares the two recordings element by element and, given a short file that states the intended change, sorts every difference into **as asked**, **consequence**, **side effect** or **not applied**.

No model is needed for a verdict. A screen that could not be checked is a failure, not a pass.

Version 0.1.0. Web only. macOS only for runs with the network closed. Not on npm.

## Quick start: one real change on Actual Budget

[Actual Budget](https://github.com/actualbudget/actual) is an open-source budgeting app (MIT). Its change 9497 fixed a search box that covered the add button. These steps capture four screens at the commit before the fix and at the commit after it, then check the result against a statement of what the change was meant to do.

You need macOS (the runs use its `sandbox-exec` to close the network), Node 22.18 or later, git, curl, and yarn (the driver installs Actual Budget with it). Setting up uses the network: cloning, installing, and fetching the browser. Every capture runs with the network closed.

1. Get the tool and its browser. In a fresh clone of this repository:

   ```bash
   npm ci --ignore-scripts
   ```

   ```bash
   npx playwright install chromium
   ```

   The second command fetches the Chromium build that Playwright 1.62.1 uses; if that build is already installed, it does nothing.

2. Check the install on one case of the test set. No app is needed:

   ```bash
   scripts/sandboxed.sh node src/cli.ts run --testset evidence/testset --cases ADM-026 --case-conditions --out out/install-check
   ```

   It should print `FAIL` and a list of errors: the case's faulty page has text with almost no contrast, and the tool reports it.

3. Clone Actual Budget into a work folder:

   ```bash
   git clone https://github.com/actualbudget/actual work/repo
   ```

4. Capture the commit before the fix. The driver's arguments are the work folder, the commit, a free port for the app's dev server, and the output folder; anything after them goes to the tool. It checks the commit out under `work/wt/`, installs it with install scripts off (this uses the network), then starts the dev server and the tool, each with the network closed. Run it as it is, not under `scripts/sandboxed.sh`. The first start can take several minutes. Its logs are in `work/logs/`, and the tool's own log is `run.log` in the output folder.

   ```bash
   demo/actual-budget/run-commit.sh work 7aec2de0ff903f921f6de4435085f99fb0df4c1d 5331 out/9497-before --only payees,rules,schedules,tags --widths 520,600,700 --text default --themes light --repeatable
   ```

5. Capture the commit after the fix the same way:

   ```bash
   demo/actual-budget/run-commit.sh work 2ee836c222104854e0dedb904f940f4a4aca4a22 5332 out/9497-after --only payees,rules,schedules,tags --widths 520,600,700 --text default --themes light --repeatable
   ```

6. Verify the change against its expect file. It was written by a separate session from the change's description and diff and from the capture before the change, and locked before the run after the change. The lock proves that order, not that the session saw nothing else: results of earlier runs of the same change were on the same disk ([`docs/round-eight.md`](docs/round-eight.md), section 6).

   ```bash
   node src/cli.ts verify --expect demo/actual-budget/expect-blind-3/9497.json --base out/9497-before/findings.json --head out/9497-after/findings.json --out out/9497-verify
   ```

   The verdict is printed, and written to `out/9497-verify/verify.json`. In the runs of 4 December 2026 this change failed on one new error: at 700 px on the rules screen the filter box wraps to a second row and the list below it gets 18 px shorter, a side effect the change's description does not mention ([`docs/round-eight.md`](docs/round-eight.md), section 4). Counts can differ a little on another machine, because fonts and the Chromium build change sub-pixel sizes.

7. Without an expect file, compare the two runs on measured values alone:

   ```bash
   node src/cli.ts compare --base out/9497-before/findings.json --head out/9497-after/findings.json --out out/9497-compare
   ```

The other changes run on Actual Budget, with their commits, screens and widths, are in [`evidence/runs/round-three.json`](evidence/runs/round-three.json); the expect files are in [`demo/`](demo/README.md).

## What works today, and what does not

Works:

- `run`, `compare`, `verify`, `check`, `select`, `diff`, `map` and `validate` (below), on a web app that you start yourself, at the widths, text sizes and themes you name.
- Runs with the network closed (macOS), with a fixed clock and seeded randomness (`--repeatable`).
- Expect files written before the run after a change and locked (`lock`, `verify --blind`).
- Tried on two open-source apps, Actual Budget and Apache Superset, on eight merged changes ([`docs/round-eight.md`](docs/round-eight.md)), and on a test set of 54 pairs of pages ([`evidence/`](evidence/README.md)).

Does not:

- There is no command that sets up an app for you. The steps a first-run command would take are listed in [`docs/first-run.md`](docs/first-run.md); the command was written and is not included in this repository. For now you start the app yourself, or write a driver like `demo/actual-budget/run-commit.sh`.
- There is no page that shows saved runs. One was written and is not included.
- No iOS or Android. [`docs/design-clients.md`](docs/design-clients.md) says how they would be captured; nothing is built.
- Runs with the network closed need macOS's `sandbox-exec`. The tool has only been run on macOS.
- The list of rules that may fail a plain run alone, and several limits, are provisional: each rests on one test set or a few pages.

Every known way the tool can let a real fault pass, or fail a good change, is in [`docs/known-limits.md`](docs/known-limits.md).

## Evidence

[`evidence/`](evidence/README.md) holds a [short summary](evidence/failure-summary.md) of the failure study the tool was built from, the test set of 54 pairs of pages, the results of the tool and fourteen published checkers on it, and the runs on Actual Budget. Each number in its README names the file it comes from.

## The loop on your own app

Make a screen map once, then run the base commit and the head commit, each against its own running copy of the app:

```bash
node src/cli.ts map --root /path/to/app --out screens.json
```

```bash
scripts/sandboxed.sh node src/cli.ts run --screens screens.json --base-url http://127.0.0.1:3000 --repeatable --out runs/base
```

```bash
scripts/sandboxed.sh node src/cli.ts run --screens screens.json --base-url http://127.0.0.1:3001 --repeatable --out runs/head
```

Then `compare` the two runs, or `verify` them against an expect file. A minimal `expect.json`:

```json
{
  "schema": "expect/0.2",
  "summary": "On narrow screens the Add button gets its own row.",
  "changes": [
    { "id": "add-button", "element": { "role": "button", "nameContains": "Add new" }, "change": "place", "direction": "down" }
  ]
}
```

Every line says which way the change goes (a `direction`, or `from` and `to`), so that the reverse of the change does not meet it. Write the expect file from the change's description before looking at any run output, and do not edit it afterwards. `lock` fixes an expect file before the run after the change, and `verify --blind` checks that ([`docs/compare-verify.md`](docs/compare-verify.md), section 6a). `--base-repeat` and `--head-repeat` give a second run of a commit, and a screen map can name volatile elements (section 6b).

## What the verdicts mean

Per element: `changed`, `moved` (displaced with its neighbours by the same amount), `worsened`, `appeared`, `gone`.

`compare` fails on a worsened element, on a control that went (an interactive element with a name that is no longer there), on a new finding that a checker calls an error, and on any coverage gap.

`verify` fails on a change that was not applied, an expectation that names nothing before the change (an expectation error, counted apart), a side effect that made something worse, a control that went without being asked to, a new error finding, a client that was not checked, and any coverage gap. `--strict` fails on any side effect, on any line that names more than 0.3 of a screen's elements, and on a screen where all the lines together name more than that.

Only an element that moved is a consequence of an asked change. A change in size, colour, text or visibility on an element the expect file does not name is a side effect. A new error on an element the change was meant to affect fails too, and says so; the expect file can accept it with an `accept` line (rule, element, screens, reason), and an accepted error is still printed on every run.

When under half of the texts on a screen are found in both runs and under 0.7 of its elements can be paired, the screen was replaced: both commands report the gap "screen replaced, comparison not meaningful" for it. These limits are provisional (they rest on one replaced page) and the output says so. A gap fails the run.

How "worse", "moved" and "consequence" are decided, and what they miss: [`docs/compare-verify.md`](docs/compare-verify.md).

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

Design notes: [`docs/design-formats.md`](docs/design-formats.md), [`docs/design-clients.md`](docs/design-clients.md).

## Checkers

The tool's own rules, plus three wrapped checkers. Licences of every dependency: [`LICENCES.md`](LICENCES.md).

| Checker | Version | Licence |
|---|---|---|
| record-rules (this tool) | 0.1.0 | MIT |
| axe-core | 4.13.0 | MPL-2.0 |
| @spelech/playwright-layout-inspector | 1.0.0 | MIT |
| @yitec/renderlint | 0.2.0 | MIT |

In a plain run only a rule that is clean on the fixed pages of the test set and has a catch there raises an error (`src/rule-policy.json`, computed by `harness/policy-proposal.mjs`). Every other rule counts only in a comparison, when its finding is new. **The list is provisional**: it was computed on 8 December 2026 from one test set of 54 cases, the same one the tool is scored on.

## Layout

How the parts work together, with a diagram: [`docs/architecture.md`](docs/architecture.md).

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
| `demo/` | Setup steps, drivers and expect files for the runs on Actual Budget and Apache Superset |
| `.github/workflows/` | The checks run on each pull request |
| `scripts/build.ts` | Writes `dist/`, the JavaScript the npm package holds |
| `evidence/` | A short summary of the failure study, the test set, the results on it, and the runs on Actual Budget |

## Tests

```bash
scripts/sandboxed.sh npm test
```

How to set up, test and send a change: [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Licence

Code: MIT, see [`LICENSE`](LICENSE). Evidence (`evidence/`): CC BY 4.0, except the programs of the test set, which are MIT; see [`evidence/LICENSE`](evidence/LICENSE). Copyright (c) 2026 Haider Ilyas.
