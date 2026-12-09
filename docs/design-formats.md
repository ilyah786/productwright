# Design note: the capture and findings formats

Version 0. Schemas: `schemas/capture.schema.json` (`capture/0.2`) and `schemas/findings.schema.json` (`findings/0.3`). Samples: `samples/`. The diff, expect, workspace and verify formats are described in `compare-verify.md` and `design-clients.md`.

## The split

1. **Capture.** The runner opens one screen in one state under one set of conditions and writes down what it measured: every visible element's box, text lines, the styles that matter, the clip box that hides its overflow, layout shift, DOM changes in the last second, console and page errors, and the viewport it actually got.
2. **Judging.** A checker reads a capture and returns findings. A checker never has to open a browser.

The same capture can be judged again with new rules or new thresholds without loading a page. On Android and iOS only the capture step is new: the findings format, the scoring and the coverage logic stay.

One exception is allowed and marked. A wrapped web checker that needs the live page (axe-core, Playwright Layout Inspector, renderlint) implements `inspect(page, capture)` instead of `judge(capture)`. Its findings come back in the same format. The tool's own rules use `judge` only.

## Capture (`capture/0.2`)

| Field | Holds |
|---|---|
| `client` | Which client of the product this is. Only `web` is built. |
| `screen`, `state` | The stable screen id and the state name (`default` until states exist). |
| `conditions` | What was asked for: width, height, text size (`default` or `largest`), theme. |
| `got` | What the browser really gave: inner width and height, root font size, colour scheme, device pixel ratio. A run that asked for 320 and got 500 says so here. |
| `document` | Scroll width and height, client width. |
| `elements[]` | In document order. `sel` (stable selector), `tag`, `depth`, `role` and `name` (as the browser computes them), `bg` and `contrast` (text over the first opaque colour behind it), `seen` (of five sample points: cut, scrolled out, covered), `box` in page coordinates, `text`, `lines` (one box per rendered text line), `style` (only values that differ from the default), `clip` (the box that cuts its overflow, if any), `marks` (the caller's selectors this element matches; set only when the caller named regions of interest). |
| `layoutShift` | Cumulative layout shift and its entries, from the browser's own observer. |
| `stability` | DOM changes in the last second of the wait, whether the network went quiet, and `loading`: the loading indicators still on a near-empty screen when the wait ended. |
| `console`, `pageErrors`, `failedRequests` | What the page said and what it failed to load. |
| `aria` | The accessibility tree as text. |

## Findings (`findings/0.3`)

One file per run. Top level: `schema`, `tool`, `run` (start, finish, checkers with version and licence, thresholds, `largestTextPx`, `comparedWith`), `coverage` (`selected`, `checked`, `gaps`, `ratio`), `verdict` (`pass`, `findings`, `errors`, `warnings`, `newErrors`, `worsened`, `gaps`, `byClient`), `findings[]`. `run.unseededWorkers` lists every worker that started without the fixed clock and seed.

| Field | Example |
|---|---|
| `id` | `"3f9a1c0be27d"`. See "The finding id" below. |
| `client` | `web` |
| `status`, `matched` | `new`, `present`, or `not-compared`; for `present`, why: `element`, `group`, `moved` or `anchor` |
| `screen`, `state` | `orders.id`, `default` |
| `conditions` | `{ "width": 320, "height": 568, "text": "largest", "theme": "dark" }` |
| `element` | `{ "selector": "main > div.card > div.title", "anchor": "\"Order 1042\"", "box": [16, 80, 220, 14] }`, or `null` for a page-level finding |
| `rule` | `{ "id": "clipped-line", "checker": "record-rules", "checkerVersion": "0.0.1", "licence": "…", "kind": "fit" }` |
| `severity`, `checkerSeverity` | What the run acts on, and what the checker itself said. Each is `error`, `warning` or `info`. |
| `measured`, `threshold` | `{ "value": 9.5, "unit": "px" }` against `{ "value": 2, "unit": "px", "source": "checker-default" }` |
| `message` | One plain sentence. |
| `screenshot` | Path of a cropped image, or `null` (crops are made only with `--shots`). |

`kind` is one of `fit`, `contrast`, `target`, `name`, `shift`, `blank`, `other`. It lets an agent group findings from different checkers that describe the same fault.

### The finding id

The id is a hash of: screen, state, conditions, checker, rule, the element's **anchor**, and an ordinal (1 for the first finding with those six, 2 for the second).

The anchor names the element by what it is, never by where it sits. The runner asks the page for it, in this order:

1. the element's `id`, when it is unique in the page and does not look generated (no colon, no run of three digits);
2. its `data-testid`;
3. its label or leading text, first 40 characters: `aria-label`, `alt`, `title`, `placeholder`, `name`, else its rendered text. A `role` attribute goes in front;
4. its tag name, for an element with no text at all;
5. if the checker's selector matches nothing in the page, the last step of that selector without its position.

There is no selector path, no class name and no position in the anchor. So the id stays the same when a fix adds or removes a wrapper, renames a class, or moves the element. This was a review finding: with the path in the key, the same content inside a new `<span>` or a new scroll box counted as a new finding.

What the anchor does not survive, stated plainly:

- A change to the element's own leading text (new copy, a date, a counter) makes its findings look new.
- An element and a wrapper that holds only that element have the same anchor. That is intended (it is how a wrapper is survived), and the ordinal keeps their ids apart.
- Two unrelated elements with the same leading text share an anchor. Compare then matches by count and, among equals, by nearest position.
- Elements with no id, test id or text (an icon, an empty box) are told apart by tag and count only.
- A fix that moves text into a different element with different leading text (two texts wrapped together in one new element) still makes findings look new.

### Status and compare mode

A plain run sets every `status` to `not-compared`. Compare mode (`--against-url`, `--against`, or the `compare` command) takes a base run and marks each finding of the head run:

- `present`: the base run has the same rule on the same element (see `compare-verify.md` for how elements are paired, and for the two cases where a finding on a moved element is also `present`);
- `new`: it does not.

When the two runs have no saved captures (`--findings-only`), findings are compared by anchor instead: same screen, state, conditions, checker, rule and anchor, nearest place first.

With a base, `verdict.newErrors` counts the new findings a checker calls an error (see Severity) and `verdict.worsened` counts the elements whose measured values got worse; either fails the run; `verdict.errors` still counts every error of a rule that may fail a run alone. A screen that the base run did not check cannot be compared: it is a coverage gap, and all its findings are `new`.

### Severity

`checkerSeverity` is the checker's own word. `severity` is what a plain run acts on, after the severity policy in `src/rule-policy.json`.

The rule (3 December, round three): a rule may fail a run on its own only when it is clean on the fixed pages of the test set and has at least one catch there. Every other rule fails a run only in compare mode, when the finding is new. A plain run is not a product mode; compare is.

- The policy file lists the rules that have earned it (`failsAlone`, 18 rules today). The list is provisional: it is computed from one test set, the same one the tool is scored on (the file's `status` and `note`). `harness/policy-proposal.mjs` computes the list from the case run and the grid run on the test set and the reviewers' verdicts; nobody picks a rule by hand.
- In a plain run, an error from any other rule has `severity: warning` and `checkerSeverity: error`. It does not fail the run.
- In compare mode, `verdict.newErrors` counts the new findings whose `checkerSeverity` is `error`, from any rule. Any of them fails the run.
- A rule the test set never triggers is not on the list, so it cannot fail a run alone.

### Repeatable rendering

Compare mode is only useful when two runs of the same commit draw the same screen. `--repeatable` switches on three measures, and `run.repeat` records them (two runs with different settings cannot be compared):

| Flag | What it does |
|---|---|
| `--freeze-time <date>` | `Date.now()` and `new Date()` give one fixed moment, in the page and in its web workers. Timers and `performance.now()` still run. |
| `--seed <n>` | `Math.random`, `crypto.getRandomValues` and `crypto.randomUUID` give the same sequence every time, in the page and in its workers. |
| `--block-outside` | A request to any other machine is refused at once, the same way every time. |

Stored data is fixed without a flag: every capture starts in a fresh browser context. A worker gets the clock and the seed before its own first line runs, because the runner puts the script in front of the worker's file. A worker started from a blob address gets it late.

### Coverage and the exit code

- `checked` holds a screen only when every capture of it succeeded **and every checker ran on every capture**. A screen where a checker threw is a gap, not a checked screen.
- A screen that answers with an HTTP error, a selected screen with no address, and a setup step that fails are gaps too.
- A screen that still shows a loading indicator and almost no text of its own after the wait "never finished drawing": a gap, not a checked screen. An indicator is a visible element with `aria-busy`, a progress bar with no value, or an endless animation. "Almost no text" is under 80 characters outside navigation, header, footer and sidebar. The wait is 8 s by default.
- A screen that lands on a different address than the one asked for is a gap (`capture.screen.landedUrl`). The same address passes; so does one the app moved under a prefix (`/payees` to `/settings/payees`) or extended (`/reports` to `/reports/<id>`). `/summary` landing on `/budget`, or any screen landing on a sign-in page, does not. A wrong screen drawn at the asked address is still not detected.
- The exit code is 1 when there is any gap or any `error` finding (in compare mode: any new error). Warnings never fail a run.
- The run prints errors only. Warnings are always in `findings.json`; `--show-warnings` prints them too.
- `diff` exits 1 when the change selects no screen, because then nothing was checked. `--allow-empty` turns that into 0 for a change that is known to touch no screen.
- A changed UI file that no screen imports selects every screen, and the run says which file caused it.

## Screen ids

The id is made from the route: `/orders/:id/refund` becomes `orders.id.refund`, and `/` becomes `home`. It does not change when files move or are renamed, and it changes only when the address does. The screen map (`screens/0.1`) holds each screen's id, route, entry files and, where a route has parameters, the URL to open.

## Thresholds

All in one place (`src/constants.ts`), all overridable from the command line. Each finding names where its threshold came from: `checker-default`, or `config` when the run set it.

| Threshold | Default | Note |
|---|---|---|
| Touch target | 24 px | The WCAG 2.2 AA minimum. A house value such as 44 px is one flag: `--touch-target 44`. A link inside a sentence is not held to it (WCAG 2.2 success criterion 2.5.8, the inline exception): a touch-target finding on such a link is not kept. The test for "inside a sentence" is in `src/inline-target.ts`. |
| Largest text | 24 px browser default font size | `--largest-text 32` gives 200%. It changes only text sized relative to the browser default (rem, em, keywords, %). |
| Layout shift | 0.1 | The browser metric's "good" limit. Under it the shift is still reported, as `info`. |
| Clipped line | 2 px, or a tenth of the line height if larger | |
| Not settled | 20 DOM changes in the last second | |

## Own rules

The rule followed: the tool gets a rule of its own only for a kind of failure that the permissively licensed checkers tried did not report. Five rules exist:

| Rule | The gap it fills |
|---|---|
| `clipped-line` | A text line cut by a too-short box that hides overflow. |
| `layout-shift` | A screen that jumps after it is first drawn. |
| `not-settled` | A page that keeps rebuilding itself. It has fired on the tool's own fixture only. |
| `page-error`, `console-error` | A blank or broken screen whose only signal is a script error. |

No rule was written for overflow, overlap, contrast or touch targets: the wrapped checkers cover those.

## Alternatives rejected

| Alternative | Why not |
|---|---|
| Screenshots as the capture, judged by image comparison | Needs a stored "good" image per screen and condition, fails on any intended change, and tells the agent nothing about which element to fix. Crops stay as evidence only. |
| Checkers talk to the browser directly, no capture | Simplest on web, but every rule would be rewritten for Android and iOS, and nothing could be re-judged without a reload. |
| SARIF as the findings format | Built for source lines. Screen, state, conditions, measured value and coverage all end up in free-form property bags, so a reader gains nothing from the standard. A SARIF export can be added later. |
| The checker's own output passed through | Each checker has its own shape, and each would need an adapter wherever its output is read. One format moves that cost into the tool, once. |
| Full computed style for every element | A capture of one page grew past 5 MB. Only values that differ from the default are kept. |
| Screen ids from file paths or from a hash of the page | A file move or a copy change would give the screen a new id and lose its history. |
| A build step (compile TypeScript to JavaScript) | Node 22.18 and later run `.ts` files directly. No build means the three commands in the README are the whole setup. Cost: only erasable TypeScript syntax, and Node 22.18 as the floor. |
