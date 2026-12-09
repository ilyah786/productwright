# Web page fault test set

54 small cases for testing tools that check web pages. Each case is a pair of static pages:

- `bug.html` shows one fault (something that does not fit, moves after load, has low contrast or a missing name, stays blank or never goes idle);
- `fixed.html` is the same page with that fault repaired, and nothing else changed.

Each case also has a probe: a small function that runs in the page and measures the fault directly. It says `present: true` on the bug page and `present: false` on the fixed page. A checker under test can then be scored on whether it finds the fault on the bug page and stays quiet on the fixed one.

Every page was written by hand from a one-line description of the fault (in `faults.json`). The sites, words, names, colours and sizes are all made up. The pages load nothing from the network: CSS and scripts are inline, and pictures are inline SVG.

## Layout

| Path | Holds |
|---|---|
| `faults.json` | The 54 one-line fault descriptions, with the device and theme for each |
| `cases/<id>/bug.html` | The page with the fault |
| `cases/<id>/fixed.html` | The same page without it |
| `cases/<id>/case.json` | What the case is and how to measure it |
| `src/cases/<id>.mjs` | The source both pages and `case.json` are built from |
| `tools/helpers.js` | Measuring helpers used by the probes |
| `tools/build.mjs` | Builds `cases/` from `src/cases/` |
| `tools/check.mjs` | Opens every page and runs its probe |

## The case file

```json
{
  "id": "ADM-046",
  "group": "width",
  "measure": "horizontal-overflow",
  "title": "One line: the fault on this page, with its numbers",
  "viewport": { "width": 390, "height": 844 },
  "theme": "dark",
  "state": "What the page is doing when it is measured",
  "probe": "async () => { … return { present: true, value: { … } }; }",
  "expect": { "selectors": ["[data-fault]"], "axeRules": [], "axeRulesOnFixed": [] }
}
```

- `id`, `group`, `measure` are copied from `faults.json`. The groups are `width` (does not fit), `shift` (moves after load), `a11y` (contrast, target size, names) and `blank` (blank or never idle).
- `viewport` and `theme` are the conditions to open the page under. Each page is built in its theme and sets `color-scheme` to match.
- `probe` is the source of a function. Run it in the page; it returns `{ present, value }`. `value` holds what it measured (sizes, contrast ratios, layout-shift totals, counts). Some probes wait up to about 2.5 seconds, because their fault shows after load.
- `expect.selectors` are the elements a correct finding would be on or around. The faulty element carries the attribute `data-fault` on both pages.
- `expect.axeRules` are the axe-core rule ids that fire on the bug page and not on the fixed page: the case's fault as axe sees it. An empty list means axe reports no violation for the fault. These were measured with axe-core 4.13.0 (violations only; "needs review" results are not counted); the measurement is in `handoff/axe-measured.json`.
- `expect.axeRulesOnFixed` are the axe-core rule ids that fire on the fixed page. They are not part of the case's fault and should not be scored as a finding of it. Most are `region` and `landmark-one-main`, because these small pages do not put all their content in landmarks.

## Running a probe

Open the page at the case's viewport and theme, wait for the `load` event, then evaluate the probe:

```js
const c = JSON.parse(fs.readFileSync('cases/ADM-046/case.json', 'utf8'));
const context = await browser.newContext({ viewport: c.viewport, colorScheme: c.theme });
const page = await context.newPage();
await page.goto(`${origin}/cases/${c.id}/bug.html`, { waitUntil: 'load' });
const { present, value } = await page.evaluate(`(${c.probe})()`);
```

Start the probe straight after `load`. Some of them watch what happens next. For example, COM-035 holds on to the elements the server sent before the page script replaces them.

## Checking the whole set

`tools/check.mjs` serves this folder on 127.0.0.1 and opens each page in Chromium with Playwright. It uses the case's viewport and theme and refuses every request to another host. It runs the probe and prints, for each case, whether the bug page gives `present: true` and the fixed page `present: false`. It also runs a plain lint of its own on each fixed page and prints what it finds: text contrast, 44 px targets, sideways scrolling, missing names, more than one `main`, and layout shift. Add `--lint-bug` to lint the bug pages too.

```bash
PLAYWRIGHT_FROM=/path/to/a/folder/with/node_modules/playwright node tools/check.mjs
```

Options: `--cases ID,ID` checks only some cases, `--concurrency N` sets how many pages are open at once (default 4), `--no-lint` skips the lint, and `--widths 320,390,768,1440` also lints every fixed page at each of those widths (at the case's height and theme, after the page has had 2.6 s to settle). The run exits 0 only when every case passes.

Measurements that depend on text width (word breaks, wrapping, overflow) were tuned with the default fonts of Chromium on macOS. The probes of those cases report `beyondLimitPx`: how far past its limit the bug page is (positive) or how far inside it the fixed page is (negative). The checker prints these in a table and marks any under 16 px. With other fonts the numbers move, but a margin of 16 px or more should hold the result.

## Limits

### Text-width margins

Some results depend on how wide the browser draws text. Those probes report `beyondLimitPx`: how many pixels the bug page is past the limit that decides the result, and (as a negative number) how far the fixed page is inside it. `tools/check.mjs` prints them after the cases and marks any margin under 16 px. Measured in Chromium on macOS with its default fonts:

| Case | What the limit is | Bug page past it | Fixed page inside it |
|---|---|---|---|
| ADM-016 | The badge word's right edge against the name beside it (and against the circle) | 24 | 18 |
| ADM-020 | The card's heading against the pane's left edge, and the last button against its right edge | 70 | 94 |
| ADM-029 | Longest word against the inside of its button; on the fixed page the row of buttons against the header | 26 | 71 |
| ADM-031 | Lowest tile against the top of the next section's text | 68 | 36 |
| ADM-046 | Rightmost content not in a scrolling box against the screen's right edge | 204 | 16 |
| ADM-079 | Last tab against the clipping row; on the fixed page the widest tab against the wrapping row | 278 | 285 |
| ADM-084 | As ADM-046 | 108 | 16 |
| ADM-089 | Free width beside the column against three times the column's width | 495 | 2272 |
| ADM-144 | The Search button's right edge against the screen's | 25 | 16 |
| COM-042 | Last button against the screen; on the fixed page the widest label against the inside of its button | 72 | 74 |
| COM-056 | Bottom of the second line's glyphs against the bottom of the title box | 4 | 1.4 |
| COM-056b | The counts' text against the link (across and down) | 18 | 19 |
| COM-109 | Longest word against the inside of its tab; on the fixed page the widest tab against the tab row | 17 | 219 |
| COM-172 | Content height against the card's height | 90 | 0 |
| COM-175 | Bottom of the first departure against the bottom of the band | 45 | 90 |
| COM-179 | Last button against the screen; on the fixed page the widest item against the wrapping header | 107 | 104 |
| COM-181 | Lowest answer against the top of the footer | 82 | 16 |
| COM-217 | How far the picture's top is below the point where a quarter of it shows, and the Next button against the screen's bottom | 98 | 474 |
| COM-206 (fixed page only) | Room left in the reserved blurb and headline space; the case itself is measured by layout shift | – | 16 |

Two cases are under 16 px:

- **COM-056 (4 px past, 1.4 px inside).** The fault is cut descenders on the second line of a title. A descender is about 4 px deep in an 18 px title, so the bug page cannot go further past the limit without cutting more than the descenders. Adding room below the title on the fixed page does not work either: Chrome lays out the clamped third line there, and its top would show. Both sizes are in `em`, so they scale with the font size. A font whose glyphs are taller than its 1.3 line height could still show a small cut on the fixed page.
- **COM-172 (fixed page 0 px).** The fixed card is refitted to its content whenever the content changes size, so it always matches its content height exactly, whatever the font. It does not rely on a margin.

### Cases measured in a special way

- **COM-035** (a first render that does not match the server's markup). Replacing the server's markup creates new nodes, and the browser does not count new nodes as moved. So the layout-shift total stays near 0 (0.011, from a footer that does move), even though the list visibly jumps about 150 px. The probe keeps references to the elements the server sent and checks after 1.5 s whether the script threw them away: 17 of 17 on the bug page, none on the fixed page. Start the probe right after `load`, before the page script runs at 600 ms.
- **COM-038** (a leftover query value). A checker opens `bug.html` without a query, so both pages write `?view=share` into the address on load to stand for the leftover value. The case's `state` field says so.

## Licence

- **Code is MIT:** the probes (wherever they appear, including the `probe` string inside each `case.json`), the tools in `tools/` (the checker, the measuring helpers and the build script `tools/build.mjs`), and the code in `src/cases/`.
- **Pages and case data are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):** `bug.html` and `fixed.html`, the other fields of each `case.json`, the page text in `src/cases/`, and `faults.json`.

Copyright (c) 2026 Haider ilyas.

MIT licence: Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
