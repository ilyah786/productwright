# Four other tools, compared with Productwright

Read on 3 December 2026 from each tool's own pages. Nothing was installed or run. "Inferred" marks a conclusion that the page does not state.

## 1. unasked (npm)

**Does.** A command-line tool that reads an agent's code change and flags edits that do not relate to the task. Version 0.2.0, the only release, published 8 September 2026. MIT. 1 GitHub star.

**Measures.** The git diff, as text and file paths. The task comes from a `-t` flag, the last human prompt in a Claude Code transcript, or the commit message. Each file is sorted as in scope, adjacent, out of scope or unscoped. It also flags risky patterns: skipped tests, `@ts-ignore`, added dependencies. No model: "There is no model call here."

**Overlap.** The same question as Productwright's `verify`: was this asked for? It also uses rules, not a model, and has a "consequence" bucket (adjacent).

**Differs.** It reads code only and never renders a screen. Scope is per file, matched by words in the prompt. Its README says it does not know if the code is correct. No base-to-head comparison of measured values.

Note: a separate Python tool with the same name is on PyPI (0.14.0, 5 August 2026, MIT, another author). It does the same job with file-level rules and no model.

## 2. ProofShot

**Does.** A CLI that wraps a browser session so an agent can show its UI work. The agent drives the browser; ProofShot bundles the evidence for a human. Version 1.6.0, 14 April 2026. MIT. 874 stars. Built on Vercel's agent-browser.

**Measures.** A video, screenshots at key steps, the browser console log, the dev server log, a timed action log, an HTML viewer and a summary. Errors are found in logs by pattern matching. `proofshot diff` compares screenshots with a baseline folder.

**Overlap.** Runs a real browser locally. Has a baseline comparison. Can post results to a pull request.

**Differs.** It gathers evidence and gives no verdict on the UI; a person judges. The agent chooses what to visit, so coverage depends on the agent. No stated control of clock, network or randomness. No per-element measurements, no accessibility checkers. Web only.

## 3. Decantr

**Does.** "Agent-neutral UI change control for codebases edited by AI." It checks the current git change against the components, styles, interaction rules and source boundaries the project already has. CLI 3.11.4, MCP server 3.11.5 with eight tools. MIT. 8 stars, 2,364 commits.

**Measures.** Source code. Findings are anchored to source files. Results are pass, attention or not proven. The README mentions "browser evidence" as an optional input, but the CLI and verifier packages depend on TypeScript and no browser library. Inferred: the analysis is static, and no model gives the verdict (no model SDK in the dependencies; the README does not say).

**Overlap.** Starts from a diff. Runs locally. Reports "not proven" rather than passing silently, like Productwright's coverage gap. Keeps a contract of project design rules.

**Differs.** It checks that code follows the project's existing design system. It does not render screens or measure boxes, colours or text. The intent is the project's standing rules, not the author's statement of one change. Its README says it does not yet claim to improve model outcomes.

## 4. UI Verify (uiverify.ai)

**Does.** A hosted visual regression service. It renders the screens a change touches, compares them with accepted baselines, and posts a verdict on the pull request. Client code is MIT (41 stars); rendering, diffing and judging run on its servers. Free tier, paid plans.

**Measures.** Screenshots, diffed pixel by pixel. The SDKs upload serialised DOM and resources for replay, or finished PNG files. Animations, timers, fonts and randomness are pinned. An AI judge labels each changed snapshot as intended change, regression or flake. A person accepts or denies.

**Overlap.** Closest in shape: picks only affected screens, pins sources of flake, compares with a baseline, separates intended change from regression. Covers iOS and Android through uploaded screenshots.

**Differs.** A model gives the verdict, and intent is guessed from the pull request, not stated in a file. It compares pixels, not measured values per element. Hosted and paid, not local. Other things share this name ("verify-ui" agent skills, SnapDiff's `verify_ui_change`); this is the product.

## Comparison

| Tool | Measures | Model in the loop | Needs a stated intent | Baseline compare | Platforms | Licence |
|---|---|---|---|---|---|---|
| Productwright | Per-element box, colours, text, role, name, clipping; accessibility tree; checker findings | No | Yes, "expect" file (next) | Base vs head commit | Web; iOS, Android planned | MIT |
| unasked (npm) | Code diff, file paths, risky patterns | No | Yes, the task prompt | No | Any git repo; no UI | MIT |
| ProofShot | Video, screenshots, console and server logs | No verdict; the agent drives | No (optional description) | Screenshots vs a folder | Web | MIT |
| Decantr | Source code against project design rules | Not stated; inferred no | No; uses project contract | Optional in `verify --full` | Web front ends | MIT |
| UI Verify | Screenshots, pixel diff; DOM uploaded for replay | Yes, AI judge; human accepts | No; inferred from the PR | Accepted baselines, versioned | Web; iOS, Android, desktop by screenshot | Client MIT; service commercial |

## Sources

- unasked (npm): https://registry.npmjs.org/unasked and https://github.com/furkanyesildag/unasked
- unasked (PyPI): https://pypi.org/project/unasked/ and https://github.com/Lakshay1509/unasked
- ProofShot: https://github.com/AmElmo/proofshot and https://registry.npmjs.org/proofshot
- Decantr: https://github.com/decantr-ai/decantr , https://raw.githubusercontent.com/decantr-ai/decantr/HEAD/README.md , https://registry.npmjs.org/@decantr/cli/latest , https://registry.npmjs.org/@decantr/verifier/latest
- UI Verify: https://uiverify.ai , https://uiverify.ai/docs , https://github.com/uiverify/uiverify

## Not verified

- unasked (npm): weekly downloads and last commit date. The npmjs.com page returned 403; facts come from the registry and the README.
- ProofShot: whether it pins clock, network or randomness (not mentioned). Download counts.
- Decantr: whether a model takes part in a verdict; what "browser evidence" contains; which frameworks are supported; the release date of 3.11.4 (a release note filename suggests 3 November 2026).
- UI Verify: which model the judge uses and what it reads (pixels, DOM, PR text); how native iOS and Android capture works beyond uploading screenshots; version and release dates. Prices on the site were not cross-checked.
- No tool was run, so every behaviour above is as its own page describes it.
