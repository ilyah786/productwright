# Measurement harness: existing checkers against the test set

This folder runs fourteen existing checkers on every page of a test set of page pairs and prepares
the results for a reviewer. It measures the checkers; none of their code is part of this repository,
and nothing here is imported by the tool itself.

The test set is a separate folder, given by argument and only read:
`cases/<id>/{bug.html,fixed.html,case.json}` and `faults.json` (one fault line per case, with its
group: width, shift, a11y or blank).

## What counts as a catch

A checker catches a case when it reports a finding on `bug.html` that it does not report on
`fixed.html`, and a reviewer judges that the finding is there for the right reason: it describes the
fault in the case's fault line. A finding on the right page for the wrong reason is not a catch.

The scripts do the first half only. `candidates.mjs` lists the candidates: findings on `bug.html` with
no finding of the same rule and the same target on `fixed.html`. The second half is a reviewer's
judgement, written into a judgement file. `tables.mjs` counts catches from that file and refuses to
run while any candidate is unjudged.

A page that crashed or timed out is recorded with an `error` and is never counted as a page without
findings. A case with an errored page gives no candidates for that checker and is listed as not
measured.

## Scripts

| File | What it does |
|---|---|
| `checkers/package.json`, `checkers/package-lock.json` | The npm checkers, pinned. |
| `checkers/python-sources.json`, `checkers/python-requirements.txt`, `checkers/python-licences.md` | The two Python checkers (repository and commit), the packages they import, and the licence of every package those bring in. |
| `checkers/install.sh <tools folder>` | Installs all of the above into a folder outside the repository: `npm ci --ignore-scripts`, a clone of each Python checker at its commit, and a virtual environment with prebuilt wheels. Needs the network. |
| `checkers.mjs` | The list of configurations that are run, and for each the severity words counted as error-level. |
| `run-checkers.mjs` | Serves the test set on 127.0.0.1, runs each checker on both pages of each case, writes one normalised file per checker and page. |
| `adapters/*.mjs`, `adapters/py/*.py` | One adapter per checker: how it is called and how its output becomes findings. |
| `axe-measured.mjs` | Per case, the axe-core rule ids on each page; compares them with each case's `expect.axeRules`. |
| `score-tool.sh <tool folder> <test set> <run folder>` | Runs the tool itself on the test set, once at each case's own width and theme (`tool`) and once under its whole default grid (`tool+grid`), with the network closed. |
| `tool-results.mjs` | Writes the tool's findings as result files of the same shape. A capture the tool reports as a gap is taken out of both pages of its case; a page with nothing left is recorded with an `error`. The target of a tool finding is the element's anchor or `(page)`, with the condition added in the grid run. |
| `candidates.mjs` | Candidates, fixed-page findings, the review sheet and the empty judgement file. |
| `tables.mjs` | Catches per checker and group, from `candidates.json` and a filled judgement file. |
| `lib/*.mjs` | Arguments, the page server, module loading from the tools folder, result files, child processes. |
| `test/harness.test.mjs` | Tests for `candidates.mjs` and `tables.mjs` on made-up result folders. No browser. |

## Result files

`run-checkers.mjs` writes `<out>/<run id>/<checker>/<case>-<bug|fixed>.json`:

```
{ checker, version, case, page, viewport, theme, kind, themeApplied,
  findings: [{ rule, severity, message, target }], error?, probe?, browser?, ms }
```

- `severity` is the checker's own word. `target` is the selector or path the checker gives for the
  element; where a checker hands back an element and no selector, the harness builds a CSS path.
- `error` is set when the checker threw, exited without a result, or ran past its time limit
  (120 s by default; longer for the checkers that open the address themselves, see `checkers.mjs`).
  `findings` is then empty and means nothing.
- `kind` is `page` or `url` (below). `themeApplied` is false where the checker opens the address
  itself, because the harness cannot set the colour scheme there.
- `probe` (kind `page`) is what the case's own probe from case.json returned on that page load.
- Some adapters add fields: axe-core `incomplete`, Lighthouse `measures` and `runWarnings`,
  responsive-audit `gate`, renderlint's command line `stats`, QualWeb `modules`.
- `<run>/run.json` lists each invocation: time, test set commit, Node, Playwright and Chromium
  versions, and per checker the version, pages written and pages errored.
- `<run>/work/` holds files the checkers write themselves.

A result file that exists is kept; `--force` runs the page again.

## How each checker is run

Two kinds. For kind `page` the harness opens the page in Chromium through Playwright, at the case's
viewport and theme (`colorScheme`), device scale factor 1, waits for the `load` event, runs the
case's probe once, and then hands the page to the checker. Every checker gets a fresh page. For kind
`url` the checker loads the address itself at the case's viewport; the theme is not set.

The page server answers `/favicon.ico` with 204 when the test set has no such file, because a
browser asks for it by itself and a 404 would put an error in every page's console.

| Id | Checker and version | Licence | Kind | How it is called | What is a finding |
|---|---|---|---|---|---|
| `axe-core` | axe-core 4.13.0 | MPL-2.0 | page | its script injected, `axe.run` with default rules | each node of each violation; severity is the impact. `incomplete` results are stored apart and are not findings |
| `axe-core+target-size` | same | | page | the same, with its `target-size` rule switched on | same |
| `lighthouse` | Lighthouse 13.4.0 | Apache-2.0 | url | its Node API on a Chromium the harness starts with a debugging port on 127.0.0.1; categories accessibility, best-practices, performance, without the audits `bf-cache` and `document-latency-insight` (they judge the browser's start flags and the page server, which are the harness's); mobile form factor where the case's device is a phone, desktop otherwise; screen emulated at the case's viewport | each audit of those categories that it rates `fail` (score under 0.5) or `average` (under 0.9), one finding per listed element where the audit lists elements. Cumulative layout shift above zero that it still rates as a pass is kept with severity `pass` |
| `viewlint` | ViewLint 1.0.0 with @viewlint/rules 1.0.0 | AGPL-3.0-only | page | its Node API, with a view that opens a fresh harness page each time it asks; rule set `recommended` | each message; severity `error`, `warn` or `info` |
| `viewlint+all` | same | | page | the same, rule set `all` | same |
| `rlint` | rlint 0.6.0 | MIT | page | its `checkPage` function, default configuration, through a stand-in for the Puppeteer page it expects | each issue |
| `renderlint` | @yitec/renderlint 0.2.0 | MIT | page | its Playwright function on the open page, one viewport (the case's), one colour scheme (the case's), its sweep over other widths off, screenshots off, other settings at its defaults | each issue |
| `renderlint+44` | same | | page | the same, with `minTapTarget: 44` | same |
| `renderlint-cli` | same | | url | its command line on the address: one page, no crawl, no route discovery, no source scan, no screenshots, no sweep, the case's viewport; `--light` for a light case, `--dark` for a dark case | each issue it reports; `stats.schemes` in the result file says which colour schemes it checked on that page |
| `html_codesniffer` | HTML_CodeSniffer 2.5.1 | BSD-3-Clause | page | its built script injected, standard `WCAG2AA` | errors and warnings; notices are left out |
| `ibm-equal-access` | accessibility-checker-engine 4.0.35 | Apache-2.0 | page | its script injected, policy `IBM_Accessibility` | every result that is not a pass; severity is its level (`violation`, `potentialviolation`, `recommendation`, `potentialrecommendation`, `manual`) |
| `alfa` | Siteimprove Alfa: alfa-rules 0.120.0, alfa-act 0.120.0, alfa-playwright 0.84.4 | MIT | page | the open page's document copied into its model, audited with the default export of alfa-rules | outcomes `failed` and `cantTell` |
| `qualweb` | QualWeb: core 0.9.5, act-rules 0.8.6, wcag-techniques 0.4.9, best-practices 0.7.13 | ISC | url | its own browser (Puppeteer, given the Chromium binary by path, started with `--no-sandbox`) on the address, its three modules, one process per page | results with verdict `failed` or `warning` |
| `viewport-sentinel` | Viewport Sentinel 0.2.0, commit 3e3b984b6264cb124476c25ce115ba17989066d5 of github.com/massimomazzariol/Viewport-Sentinel | Apache-2.0 | page | its detector functions (overflow, edge leak, shadow clipping; mobile menu where the case's device is a phone or tablet) at its standard thresholds. Its command line is not used: it runs a fixed device list on three browsers | each issue it does not mark `pass` or not applicable |
| `playwright-layout-inspector` | @spelech/playwright-layout-inspector 1.0.0 | MIT | page | `LayoutInspector.audit()` with default options | each entry of each list in its result whose name ends in `Issues` or is `issues` |
| `playwright-layout-inspector+44` | same | | page | the same, with `minTouchTargetSize: 44` | same |
| `layout-inspector` | layout-inspector-mcp, commit 5c629d6d76769492fe50a67f7ebdd82b17006030 of github.com/Rixmerz/layout-inspector | MIT | url | its `detect_issues` and `accessibility_spatial` functions called from Python (it has no command line); its other functions are not called | each issue, at every severity it reports (`error`, `warning`, `info`) |
| `viewprobe` | ViewProbe 0.2.0 | MIT | url | its `ProbeEngine` on the address, one viewport (the case's), given the harness's browser | each violation |
| `responsive-audit` | responsive-audit, commit 37b84d31ecd221f3256e0aaf16d388835d3a4d3a of github.com/lareesahu/responsive-audit | MIT | url | its script's `audit` and `verdicts` functions from Python, one size (the case's viewport), no screenshots | each item it lists; severity `fail` where its own gate fails the page for that kind of item, `advisory` otherwise |

Error-level severities, used for "fixed pages with at least one error-level finding": `error` where
the checker has that word (ViewLint, rlint, renderlint, HTML_CodeSniffer, layout-inspector,
ViewProbe); every axe-core violation whatever its impact; `fail` for Lighthouse and
responsive-audit; `violation` for IBM Equal Access; `failed` for Alfa and QualWeb; `blocker` and
`high` for Viewport Sentinel; `critical` and `serious` for Playwright Layout Inspector. The list is in
`checkers.mjs`, and `tables.md` prints it.

Fourteen checkers, nineteen configurations. The ids with a `+` are second configurations of the
same checker; `renderlint-cli` is renderlint run its other way.

Versions and licences are as each installed package states them (`package.json`, `pyproject.toml`,
`LICENSE`). ViewLint and its rules are AGPL-3.0-only: they are installed and run as test subjects, and
no code of theirs is in this repository. The same holds for every other checker.

Playwright 1.62.1 (Apache-2.0) is in the checker install as well, because three checkers import it.

The two Python checkers import Playwright for Python 1.62.0 (Apache-2.0) and fastmcp 3.4.7 (Apache-2.0), pinned in
`checkers/python-requirements.txt`. Packages that the npm checkers bring in themselves are listed, with
the licence each states, in `checkers/package-lock.json`. Packages that the Python ones bring in are listed, with the licence each states, in `checkers/python-licences.md`.

## Running everything from nothing

Needs Node, Python 3.11 or later (layout-inspector asks for it), git, and the Chromium that
Playwright 1.62.1 installs. It was run with Node 24.10.0, Python 3.11.9 and Chromium 151.0.7922.34. All paths are arguments or `HARNESS_*` environment variables; nothing is written into the
repository.

1. Install the checkers (needs the network):

   ```
   sh harness/checkers/install.sh <tools>
   ```

2. Run the checkers. Every browser run must have the network closed before the first page load: run
   the command inside whatever closes it on your machine. The script itself only connects to its own
   page server on 127.0.0.1, on a port above 5900.

   ```
   node harness/run-checkers.mjs --testset <test set> --tools <tools> --out <runs> --run-id <id> \
        [--playwright-from <folder whose node_modules holds Playwright>] [--checkers a,b] [--cases ID,ID]
   ```

   `--checkers` runs a batch; the same `--run-id` adds to the same folder. `--chromium <file>` gives
   the binary for the pages the harness opens, and `--chrome <file>` the full Chromium binary for
   Lighthouse and QualWeb (renderlint's command line and the Python checkers get `--chromium` if it
   is given, else `--chrome`); without them Playwright's own are used.

3. Step B, axe-core measured against each case's prediction:

   ```
   node harness/axe-measured.mjs --run <runs>/<id> --testset <test set>
   ```

   Writes `axe-measured.json` and `axe-predictions-wrong.md` into the run folder.

4. Candidates:

   ```
   node harness/candidates.mjs --run <runs>/<id> --testset <test set>
   ```

   Writes `candidates.json`, `candidates.md` (the review sheet: each candidate beside its case's fault
   line) and `judgement-template.json` (every candidate with `"rightReason": null`).

5. A reviewer copies `judgement-template.json`, and sets every `rightReason` to true or false.

6. Tables:

   ```
   node harness/tables.mjs --run <runs>/<id> --judgement <filled judgement file>
   ```

   Writes `tables.md` and `tables.json`: per checker, catches by group and in all, fixed pages with at
   least one error-level finding, pages errored.

Tests: `node --test harness/test/harness.test.mjs`.
