# Write five expect files, blind

A tool compares a web app before and after a change, element by element, and sorts every difference against an "expect file": what the author says the change should do. You write the expect file for five changes of an open-source app (Actual Budget), from each change's own description and nothing else.

## Blind means

- Read ONLY this folder: `BRIEF.md`, `expect.schema.json`, and for each change `<number>/description.txt` (commit message, release note, and the pull-request description where there is one) and `<number>/change.diff` (the source change). 
- Do not read anything else on this machine: no other folder, no run output, no captures, no findings, no earlier expect files, no documents of the tool. Do not run the tool, the app, a browser or any server. No network.
- You will not be told what the tool measured. Your files will be used exactly as you write them and will not be edited afterwards, so a wrong guess stays wrong. Do not hedge by listing every possibility: state what the change is meant to do.

## The format (`expect.schema.json` is authoritative; validate against it by reading it)

```json
{ "schema": "expect/0.1", "summary": "One sentence: the intended change.",
  "changes": [ { "id": "short-name", "element": { ...matcher... }, "change": "<kind>", ...options } ],
  "accept": [] }
```

- `change` kinds: `box` (place or size), `place`, `size`, `colour`, `contrast`, `text`, `name`, `role`, `visibility`, `appears`, `goes`.
- Options: `direction` `better`/`worse` (for contrast, visibility, box), `text` (the text afterwards), `atLeast` (contrast ratio to reach), `screens`, `widths`, `themes`. A dimension you name is strict: the change must show on every screen or width you list. One you leave out needs to show once.
- `element` is a matcher; every field given must agree: `testId` (the `data-testid` value), `id`, `role` (the accessible role, e.g. `button`, `link`, `textbox`), `name` / `nameContains` (accessible name, or the text when there is no name), `text` / `textContains` (the element's own text), `tag`, `selectorContains` (a piece of its CSS path, built from tags, ids, `data-testid` and class names as rendered).
- Instead of `element` an expectation can give a `pattern`, which names many elements at once: `within` (a matcher: that element and everything inside it), and/or `from` and `to` (the before and after value of the asked measure; colours are written `rgb(r, g, b)` or `rgba(r, g, b, a)` as a browser computes them).
- Only an element that merely MOVED is a free consequence of an asked layout change. A change in size, colour, text or visibility on an element that no expectation names (singly or by pattern) is listed as a side effect. So name what the change is meant to change, including by pattern where a whole region or one colour value changes.
- `accept` lines are for a new checker error you already know is intended. You have seen no run, so leave `accept` empty or out.

## The runs your files will be used on

| Change | Screens captured | Widths | Theme |
|---|---|---|---|
| 9497 | payees, rules, schedules, tags | 520, 600, 700 | light |
| 9511 | budget | 390, 1440 | light |
| 9673 | budget, accounts, schedules | 390, 1440 | light |
| 9002 | schedules, accounts | 390, 1440 | light |
| 8802 | budget, accounts, payees | 700, 1440 | light |

Screen ids are the names above. Only the light theme was captured, default text size.

## Output

Write `out/<number>.json` for each of the five (inside this folder), and `out/NOTES.md`: for each file, one short paragraph on what you took from the description and where you had to guess (matchers above all). Final reply: the five summaries and your guesses, briefly. Python as `python3 -I` if you need it; write nothing outside `out/`.
