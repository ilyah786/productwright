# Write three expect files, blind, with the check command

A tool compares a web app before and after a change, element by element, and sorts every difference against an "expect file": what the author says the change should do. You write the expect file for three changes of an open-source app (Apache Superset).

## What you may use, and nothing else

1. This folder: `BRIEF.md`, `expect.schema.json`, and for each change `<number>/description.txt` (commit message and pull-request description) and `<number>/change.diff` (the source change).
2. The output of `./check.sh <number>`, which you may run as often as you like. It resolves your file `out/<number>.json` against the capture taken BEFORE the change and prints, for each line, the screens and elements the line names, with examples. For a line that names nothing it prints what each part of its matcher finds alone.

Nothing else: do not open the script's target folders, the tool's source or documents, any capture or findings file, any earlier expect file or any other folder on this machine. Do not run the app, a browser, a server or any other command of the tool. No network. Do not rely on what you may remember of this app's code; if a matcher comes from memory and not from the diff or the check output, say so in the notes. You see nothing of the app AFTER the change and no comparison. Your files are locked when you finish and are not edited afterwards.

## What check tells you

- `ok`: the line names elements before the change; read the examples and decide whether they are the ones you mean.
- `expectation-error`: the line names nothing before the change. Later that would fail the run as a fault of the expect file. Correct the matcher.
- `too-broad`: the line names more than 0.3 of the elements of a screen. A line that broad asks for whatever it reaches and is flagged in the result. Narrow it to what the change is meant to change. The lines of a file are also measured together: `too broad together` means all your lines together name more than 0.3 of a screen.
- `resolved-after`: the capture before the change cannot say (an `appears` line, or a pattern with only `to`). Such a line is a guess; keep those few and build the matcher from the diff (role and accessible name are safer than test ids you cannot see).
- `already-there`: an `appears` line that names something that is already there.

State what the change is meant to do. Do not add lines only to make the output quiet, and do not hedge by listing every possibility.

## The format (`expect.schema.json` is authoritative; validate against it by reading it)

```json
{ "schema": "expect/0.1", "summary": "One sentence: the intended change.",
  "changes": [ { "id": "short-name", "element": { ...matcher... }, "change": "<kind>", ...options } ],
  "accept": [] }
```

- `change` kinds: `box` (place or size), `place`, `size`, `colour`, `contrast`, `text`, `name`, `role`, `visibility`, `appears`, `goes`.
- Options: `direction` `better`/`worse` (for contrast, visibility, box), `text` (the text afterwards), `atLeast` (contrast ratio to reach), `screens`, `widths`, `themes`. A dimension you name is strict: the change must show on every screen or width you list. One you leave out needs to show once.
- `element` is a matcher; every field given must agree: `testId` (the `data-testid` value; this app marks its elements with `data-test`, which the tool does not read, so use role, name, text and the class names that check shows), `id`, `role` (the accessible role, e.g. `button`, `link`, `textbox`), `name` / `nameContains` (accessible name, or the text when there is no name), `text` / `textContains` (the element's own text), `tag`, `selectorContains` (a piece of its CSS path, built from tags, ids, `data-testid` and class names as rendered).
- Instead of `element` an expectation can give a `pattern`, which names many elements at once: `within` (a matcher: that element and everything inside it), and/or `from` and `to` (the before and after value of the asked measure; colours are written `rgb(r, g, b)` or `rgba(r, g, b, a)` as a browser computes them).
- Only an element that merely MOVED is a free consequence of an asked layout change. A change in size, colour, text or visibility on an element that no expectation names (singly or by pattern) is listed as a side effect. So name what the change is meant to change, including by pattern where a whole region or one colour value changes.
- `from` and `to` are read only for the kinds `colour`, `contrast`, `text`, `name`, `role`. For `appears` and `goes` a pattern names the region element itself.
- A change for the worse on an element is never "as asked" unless the line says `"direction": "worse"`.
- `accept` lines are for a new checker error you already know is intended. You have seen no comparison, so leave `accept` empty or out.

## The runs your files will be used on

| Change | Screens captured | Widths | Theme |
|---|---|---|---|
| 46830 | dashboards, charts, datasets, savedqueries | 790, 1200 | light |
| 46222 | datasets, databases | 700, 1280 | light |
| 46235 | home | 390, 1440 | light |

The app runs with the feature flags `THUMBNAILS` and `SEMANTIC_LAYERS` on, signed in as an admin, with the project's example data loaded. Each line of a file is given a different `id`.

Screen ids are the names above. Only the light theme was captured, default text size.

## Output

Write `out/<number>.json` for each of the three (inside this folder), and `out/NOTES.md`: for each file, what you took from the description and the diff, what the check output made you change, and where a line is still a guess. Final reply: the three summaries, the final status of every line as check printed it, and your guesses. Python as `python3 -I` if you need it; write nothing outside `out/`.
