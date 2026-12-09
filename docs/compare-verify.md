# Compare on measured values, and verify against a stated intent

3 December 2026, first version. Code: `src/diff.ts`, `src/rundiff.ts`, `src/verify.ts`, `src/check.ts`. Formats: `schemas/diff.schema.json`, `expect.schema.json`, `workspace.schema.json`, `verify.schema.json`. Tests: `test/diff.test.ts` (pages in a browser) and `test/regressions.test.ts` (made-up captures, no browser).

Sections 3 to 6 were tightened after an independent review of compare and verify showed seven regressions that passed. Each rule changed then is marked "compare review".

## 1. Why

Until now `compare` asked the checkers twice and compared what they said. One change of three then gave 15 false "new errors" out of 45, because a checker that reports "the row under the notice" or "the row at the scroll edge" lands on a different row whenever the page above changes height.

Compare now reads the two **captures**: what was measured on each element. Checkers still run, and their findings are placed on those elements.

## 2. What is measured

Per element, in every capture (`capture/0.2`):

| Measure | Field | How |
|---|---|---|
| Box | `box` | Frame in page coordinates |
| Colour | `style.color`, `style.backgroundColor`, `bg` | `bg` is the first opaque colour behind the text; left out when an image or gradient is in the way |
| Contrast | `contrast` | Text colour over `bg`, with opacity applied |
| Text | `text`, `lines` | Own text and the boxes of its lines |
| Accessible name and role | `name`, `role` | As the browser computes them (`Element.computedName`, `computedRole`, switched on by a launch flag) |
| Visibility | `seen`, `clip`, `style.opacity` | Five sample points: `cut` (outside a box that hides overflow), `out` (outside a box that scrolls), `covered` (an unrelated element on top) |

A box that hides overflow does not "cut" an element when a scrolling box sits between them: what it hides is the far end of a list.

## 3. Which element is which

Elements are taken in document order. The longest common run of elements with the same tag, role, name, text and stable id (a hand-written id or a test id) is paired first; an element that says something counts four times a bare wrapper. A bare wrapper is keyed by the first element inside it that says something, so it stays with its content when a sibling is added before it. Between two paired elements, what is left on both sides is paired in order when the tags agree, which is how an element whose text changed stays the same element. An interactive element that lost all its text is still paired (compare review).

An element that changed places in the document order (added 4 December 2026): what is left over on both sides with the same tag, role, name, text and stable id is the same element. It is paired, measured like any other, and carries one more change, "place in the page order". Only elements that say something are paired this way; several with one key are paired in order. A control is paired this way before the leftovers between two neighbours are paired in order; plain text only after. The same text in the next row of a table (a time that moved on by a minute) is more often another cell than a cell that moved, so for plain text the place between the same neighbours wins. Limit: a plain text that really moved to where another text of the same tag was is read as two texts that changed. Before this, such an element was read as gone and appeared and was never measured: a button that swapped places with its neighbour and shrank to nothing passed.

## 4. Verdicts

| Verdict | Meaning |
|---|---|
| changed | A measured value differs and nothing got worse |
| moved | Only its place differs, and the paired element before or after it was displaced by the same amount |
| worsened | A measured value got worse |
| appeared | In the head capture only |
| gone | In the base capture only |

A gone element is marked `control` when it was interactive, had a name or text, and no element like it appeared elsewhere in the head capture (compare review). A control that went fails the run unless an expectation asks for it.

"Worse" is defined per measure and nowhere else:

| Measure | Worse when |
|---|---|
| Contrast | It dropped and is now under the target (4.5:1; 3:1 for text of 24 px and more) |
| Visibility | More points are covered or cut; opacity fell under 0.4; a text line sticks further out of the box that clips it |
| Box | It now reaches past the right edge of a page that scrolls sideways; it now starts before the left or the top edge of the page (compare review); an interactive target fell under the touch-target size (not a link inside a sentence: `src/inline-target.ts`) |
| Name | An interactive element had a name or text and now has neither. The capture leaves `name` out when it equals the text, so the rule reads name or text (compare review) |
| Text, colour, role, points scrolled out | Never worse by themselves |

**Changed hands.** Inside a group that moved together, "covered" can pass from one element to another: the row under a fixed bar is now another row. Newly covered sample points are excused only as far as points of the same group stopped being covered **by the same element** (compare review: it used to count elements, under any covering element, so one point freed anywhere paid for a button covered at all five).

## 5. Findings on elements

Each checker finding is placed on the capture element with the same box: the four numbers of the two boxes differ by less than 2 px in all. When a wrapper and the text inside it share a box, the finding goes to the element with text (compare review). Then:

| Status | When |
|---|---|
| present, matched `element` | The base has the same rule on the same element, and it was not much better there |
| present, matched `group` | The same rule left another element of the group that moved with it |
| present, matched `moved` | The element only moved with its neighbours, no measured value of it got worse, and more or less of it is now inside the window or its scrolling box (compare review: without the last condition any new error on a moved element was excused) |
| present, matched `anchor` | The finding could not be placed on any element, neither on a whole one nor on a part of one (6c); the old comparison by anchor was used, with the base findings that could not be placed either |
| new | Everything else |

A contrast finding on an element whose measured contrast got worse is new even when the base had the same finding. That closes the hole left in the earlier comparison of `docs/repeatable-compare.md` for checkers that give no measured value.

A compare run fails on a worsened element, on a control that went, on a new finding, and on any coverage gap. A new finding fails the run only when its checker calls it an error and its rule is not listed under `warningOnly` in `src/rule-policy.json` (section 6d). One rule is listed there today, the rule about how a button's text wraps: a new finding of it is a warning and does not fail the run. Runs without saved captures cannot be compared on measured values; that is a gap unless `--findings-only` asks for the old comparison.

## 6. Expect and verify

An expect file states the intended change (`samples/expect.sample.json`):

```json
{ "schema": "expect/0.2",
  "summary": "On narrow screens the Add button gets its own row.",
  "changes": [ { "id": "add-button-clear", "element": "add-button", "change": "visibility", "direction": "better", "widths": [520, 700] } ] }
```

- `element` is a product element named in the workspace file, or a matcher for the web client (role, name, text, test id, id, tag).
- `pattern` can stand in place of `element` and names many elements at once: a region (`within`, a matcher or a workspace element: that element and everything inside it), a property and its values (`from`, `to`, compared with the measured values of the asked `change`), or both. `{ "change": "colour", "pattern": { "from": "rgb(152, 161, 174)", "to": "rgb(77, 87, 104)" } }` names one colour token wherever it is read. `from` and `to` are read for colour, contrast, text, name and role only (contrast as a number, to 0.05; a colour matches the text colour or the background alike); with another kind the line is not checked, which is a gap. For `appears` and `goes` a pattern names the region element itself, as an element expectation does. An expectation gives an element or a pattern, not both.
- **Worse is never as asked unless the expectation says so (found by a review of side-effect grouping and pattern expectations).** An element that got worse, or a change for the worse on it, is a side-effect error even when an expectation or a pattern names it, unless that expectation has `"direction": "worse"`. Before this, one page-wide pattern with no direction made `verify` pass a regression that `compare` failed. A matcher field that is an empty string matches nothing.
- `change` is one of box, place, size, colour, contrast, text, name, role, visibility, appears, goes.
- `screens`, `widths` and `themes` are each strict when given: the change must show on every screen, width or theme listed. A dimension that is left out needs one: one screen, one width, one theme.

`verify` sorts every difference:

| Sort | Rule |
|---|---|
| as asked | An expectation names the element and the change |
| consequence | Only two kinds. (1) An element whose verdict is **moved** and whose only differences are its place and how much of it is scrolled out of view (a review of the consequence, replaced-screen and accept rules found that a moved element that also faded was free) that is inside, around, under the same grandparent as, or after an element whose layout was asked to change. (2) An element that appeared inside an element asked to appear, or went inside an element asked to go; and, inside an element asked to change its text, an element that is not a control (the same review found that a button that went there was free). |
| side effect | Everything else: a change in size, colour, text, name, role or visibility on an element no expectation names, wherever it is. It is a side-effect **error** when the element got worse, or when it is a control that went |
| not applied | An expectation that no difference answers |

An element that got worse is never a consequence. Every new error finding of a checker counts against the run; it is counted on its own (`newErrors`) and not sorted.

**Only "moved" is free (changed 3 December 2026).** Before, a box that changed size after an asked layout change, and a colour that changed inside or like an asked colour, were consequences. Now the expectation has to name them. The price is more side effects on a real change: on the five Actual Budget changes the side effects went from 33, 0, 44, 60 and 2 to 53, 38, 97, 66 and 42 (9497, 9511, 9673, 8802, 9002). None of them is an error, so the runs still pass without `--strict`; with `--strict` none of the five passes until the expect file names those elements.

**The side-effect list is grouped (added 3 December 2026).** Side effects that share the same measures and the same before and after values are one line with a count: 38 icons that all took the same new colour are `x38  colour (text): … -> …`, with up to three examples. For a box the values compared are the amounts moved and resized, so 48 elements that all moved 35 px left are one line. The lines are ordered with errors first, then by the size of the change, then by count. Size is: pixels moved or resized; the largest difference in a colour channel, alpha counted as 0 to 255, and 255 when a colour appears or goes; contrast difference × 20; opacity difference × 255; points covered or scrolled out × 50; 300 for a text, name or role; the square root of its area for an element that appeared or went. These weights are a judgement, not measured. A text or name change shows both values, so two different edits are two lines. `verify.json` holds every group under `sideEffectGroups`; the command prints the first fifteen. A size or text change on a control no expectation names is still not a failure by default (a decision by the author, 3 December 2026): a side effect fails only when it made something measurably worse, or with `--strict`.

**Expectations are written blind (the author's rule, from 3 December 2026).** An expect file is written from the change's own description by a session that has seen no run output, and is not edited afterwards. Results from an expect file that was corrected after a run are reported apart and named as such.

**Expectations are resolved against the capture before the change.** `check --expect <file> --before <run folder>` needs one run only. For each line it lists the screens and the elements the line names, with examples, and gives each line a status:

| Status | Meaning |
|---|---|
| `ok` | The line names elements that are there before the change |
| `expectation-error` | It names nothing, names nothing on a screen it lists, names a screen, width or theme that was not captured, or cannot be read (values for a kind that has none; element and pattern together). The command prints what each part of the matcher finds alone, and exits 1 |
| `too-broad` | It names more than 0.3 of the elements of a screen |
| `resolved-after` | The capture before the change cannot say: an `appears` line, or a pattern with only `to` |
| `already-there` | An `appears` line that names something already there |

`verify` does the same resolution on its base captures, and the two commands are tested to give the same answer. A line that names nothing before the change gets the result `expectation-error`, counted apart from `not-applied` (`expectationErrors` per client): the fault is in the expect file, not in the change. This is decided first: a line that names nothing before the change is an expectation error even when it matches after it. Both fail the run. An element is named by what it is before the change, as `check` lists it, so a text that changes is named by its old text with the new one in `text`. (For a short time it was also named by what it is after the change; a review of the combined share and the simplified "worse" rule showed that a line could then take elements `check` never listed, and it was taken out.) Lines are told apart by their position in the file: two lines that share an id are a gap in `verify` and an expectation error in `check`. An `appears` line is resolved on the capture after the change; when nothing like it is there it is `not-applied`, because the run cannot tell a wrong matcher from a change that did not happen.

**Too broad.** A line that names more than 0.3 of a screen's elements (screens of 20 elements or more) is listed under `tooBroad` and printed. It fails the run only with `--strict`. Every kind of line is measured: element lines and patterns on the capture before the change, a pattern with only `to` on the elements it took, an accept line on the capture after the change.

**Too broad together.** One broad line split into several is still broad. On every capture the elements named by all the lines of the file (expectations and accept lines) are counted once each, and when two lines or more together name more than the same share, the capture is listed under `tooBroad` with the id `all lines together` and the ids of its lines. The sum is measured twice, against the capture before the change and against the capture after it (which also holds what appeared), and flagged when either is over the share. `check` lists the same under `combined` from the capture before the change alone, so it cannot count an `appears` line, a pattern with only `to`, or an accept line whose element comes with the change. It is a flag, and a failure with `--strict`, like a single line. On the saved Actual Budget runs it flags none of the second blind files and none of the files corrected after runs; it flags the two files that already had a too-broad line (a first blind file, and the file with the accept line for 9497).

Why 0.3. On the saved Actual Budget captures, over the lines of the three sets of expect files: lines that name single elements reach under 0.02 of a screen, one colour value reaches 0.11 to 0.15, and the navigation region of a small screen reaches 0.21. Above that come the accept line of `expect/9497-accepted.json` at 0.33 (every row wrapper of a table, written by the author after seeing the error), a whole list at 0.58, the main grid at 0.67, the whole table at 0.79 and the page root at 1.0. All of those are broad in fact: each names a container's whole content. 0.3 lies between the largest line that names what it means (0.21) and the smallest that names a whole container (0.33). It rests on about thirty lines of one app and is provisional.

**A new error on an element the change was meant to affect.** An element is "meant" when it sorted as asked or as a consequence, or is inside an element an expectation names. A new checker error on it fails the run like any other new error, and the line says so. The expect file can accept it:

```json
"accept": [{ "rule": "playwright-layout-inspector/scrollTrap", "element": { "selectorContains": "[data-testid=\"table\"] > div" }, "screens": ["rules"],
             "reason": "The list is shorter and scrolls inside the page. That is the intended layout." }]
```

An accept line needs the rule, the element, the screens and a reason; it can name widths. It reaches only an error of that rule on a meant element that matches, and it takes one error on each capture unless it sets `count` (a review of the consequence, replaced-screen and accept rules found that a line with a broad matcher accepted every error on elements that had only moved). "Meant" is still wide: every element displaced after an asked element counts, and so does everything inside a named element, so naming the page root makes the whole page meant. An accepted error is listed under `acceptedErrors` and printed on every run; it is never dropped. An accept line that accepts nothing is a gap, and a gap fails the run.

**Screen replaced.** Two rates are taken for each capture pair. Text: how many of the texts and names of the capture that has fewer of them are also found in the other capture, in any order. Structure: how many elements of the larger capture were paired with an element of the other. A screen counts as replaced when the text rate is under 0.5 **and** the structure rate is under 0.7 (and the smaller capture has 10 texts or more). Then the diff lists no element for it, its findings are marked `not-compared`, `compare` and `verify` report the gap "screen replaced, comparison not meaningful" with the counts, and the client does not pass. A review of the consequence, replaced-screen and accept rules showed that the first measure (texts in the same order, over the larger capture, alone) called ordinary changes replaced: rows added below, the same rows re-sorted, a list reloaded with other rows, amounts changed beside kept labels. All four are compared now, with tests. Why these limits: in the saved runs 60 capture pairs score 1.0 on text and 0.99 or more on structure, and the two pairs of the one replaced page score 0.208 and 0.461. Nothing lies between, so the data does not pick the numbers: one half was taken for text, and 0.7 for structure because it is midway between 0.461 and 0.99. That is one replaced page, so the limits are provisional, and the gap line says so on every run. The rules that may fail a run alone are still applied to a replaced screen: their errors on the new page are listed under `replacedErrors` (`verify.json`) and counted in `verdict.replacedErrors` (`findings.json`), printed as "errors on replaced screens", as a plain run would report them and without a comparison with the base.

`verify` fails on: a change that was not applied; an expectation error; a side-effect error (an element that got worse, a control that went); a new error finding; a client in the workspace that was not checked; any coverage gap. With `--strict` any side effect fails, and so does any line, or all lines together, that is too broad.

## 6a. Added 4 December 2026: direction, accepted after review, revealed faults, new warnings, lock

**Direction (format `expect/0.2`).** Every expectation says which way the change goes: a `direction`, or the value before and after (`from` and `to`; on the line for an element, in `pattern` for a pattern; `text` counts as `to`). A line is as asked only when the change goes that way, so the same line is not met by the reverse of the change. A line that says neither is an expectation error in `check` and is not checked in `verify`; both fail.

| Kind | Directions | How it is read |
|---|---|---|
| size | larger, smaller | area of the box, to 0.5 px² |
| place | up, down, left, right | the box's corner, to 0.5 px |
| box | all six | as above |
| colour | lighter, darker | relative luminance of the value before and after |
| contrast | better, worse; larger, smaller | as the comparison judges it against the target; or the ratio |
| visibility | better, worse | as the comparison judges it |
| text, name, role | added, removed | from nothing, or to nothing; else `from` and `to` |

`better` and `worse` are also taken where the comparison judges a change for the better or the worse: on size, place, box and name.
| appears, goes | none | they say it by themselves |

Files in the old format `expect/0.1` no longer validate: `demo/actual-budget/expect/`, `expect-blind/` and `expect-blind-2/`, and `demo/superset/expect-blind/`. They are kept as they were run. The output of `verify` is now `verify/0.2` (it gained `result`, `newWarnings` and `revealedFaults`); outputs of earlier rounds are `verify/0.1` and are not validated by this version.

**Accepted after review.** An accept line marked `"afterReview": true` was added after the first comparison by a person who read the error. Only such a line may accept an error on an element the expectation does not name. The row says "accepted after review, not named in the expectation". The result of the run is then `passed-with-accepted-error`, never `pass`; the command prints "PASSED WITH AN ACCEPTED ERROR (not a clean pass)". The same holds for any accepted error. A file may hold one such line, and it takes one error on a capture whatever its `count`.

**Existing fault revealed.** A finding that is new on an element is set apart, and does not fail, when all three hold: at least three of the element's five sample points were cut off or covered before the change; it has none after; and nothing else measured on it changed (the same box, text, name, role, colours, contrast, opacity). The same error on the same element under other conditions is printed as supporting evidence and is not part of the test. Status `revealed` in the findings; `revealedFaults` in `verify`.

**An element that appeared.** An element with no pair is "appeared" whatever state it is in: there is nothing to compare it with. A rule that called such an element worsened when it appeared faint, covered or small was tried on 4 December 2026 and taken out again, because it failed healthy additions (found by a review of the first corrections to these rules). So this is a limit: a control that moved, was renamed and broke is read as one control gone and one appeared, and a text or control that moved and broke while a new one took its old place is read as a text change plus "appeared". In both cases only a checker's finding on the new element fails the run. A control that went fails `compare`; `verify` lists it as a side effect that made something worse unless a line names it.

**Direction over captures.** A line with a direction is not met when the named elements changed the other way on more captures than the asked way. Where the opposite shows on fewer, the line is met and the output says on how many captures the opposite shows. (Before this rule one capture out of twelve met a line with the change reversed. The rule was added after that result was seen, on the change where it was seen; it is fitted to one failure and has no held-out test.) It counts captures, not elements or pixels: a small opposite change on two captures outvotes a large asked change on one, and inside a pattern one element going the asked way meets the line on that capture.

**Direction, finer points.** `lighter` and `darker` are not met when a colour value is partly see-through. A `place` line does not ask for a change of size: a box that also changed size on the same element is a side effect unless a size or box line names it. A direction on `box` or `place` binds one axis only.

**New warnings.** New findings a checker calls a warning are printed in their own section above the side effects, by rule, and counted (`newWarnings`). They do not fail.

**Lock.** `lock --expect <file> --before <findings.json>` writes `<file>.lock.json`: a checksum of the summary, the expectations and the accept lines (and of a workspace file, when one is given), the moment, and which base run. `verify --blind` fails unless the lock is there, the checksum agrees (accept lines marked `afterReview` are left out of it, so one may be added; a workspace file given to `lock` is covered too), the base run is the locked one, and the head run started after the lock. So the tool, not a brief, says that the expectation was written before the run after the change existed. Limits: it proves the order of the two moments on one machine's clock, not what the writer had read. The lock file is plain JSON with no signature; it does not stop someone who rewrites it.

## 6b. Content that differs with no change: volatile names (redesigned 4 December 2026)

The first two versions of this rule let the tool leave out content that differed between two runs of one commit. Five reviews each found a way that passed a real fault. The author changed the design:

**The tool leaves nothing out by itself.** `--base-repeat <run>` and `--head-repeat <run>` give a second run of the base commit and of the head commit. Whatever differs between the two runs of one commit is a gap, and a gap fails the run:

| What differs between the two runs of one commit | What happens |
|---|---|
| A text | A gap. The output suggests a volatile name for it |
| Anything else: an accessible name, an element in one run only, a place, a size, a colour, a contrast, a visibility, a role, a computed style, whether the element is a control, the page's own width or scroll size | A gap |
| A finding that one run reports and the other does not (compared on the paired elements, as two commits are) | A gap. No finding is set aside |
| A second run that is the other side of the comparison, the same run, has no `findings.json` or no captures, or was made with another version, other checkers, thresholds or clock, seed and network settings | Refused, with a gap |

It makes no difference which of the two commits is unstable.

**Volatile names.** Only what a person named is left out. A screen map may name elements, for the whole map or for one screen: `"volatile": [{ "textMatches": "^\\d+ hours ago$", "reason": "..." }]`. An entry is a matcher as in an expect file (`role`, `name`, `text`, `testId`, `selectorContains`, ...), or `textMatches` (a regular expression on the element's own text, or on its name when it has no text), or both, and it must give a `reason`. `compare` and `verify` read it with `--screens <screens.json>`.

- For a named element, **its own text and its own accessible name** are left out of every comparison: between base and head, and between two runs of one commit. Nothing else about it is: a named element that shrinks, moves, changes colour or goes is compared like any other.
- Nothing is left out on any other element. A table cell that takes its name from a relative time inside it is another element: it is left out only if a name matches it too (a `textMatches` pattern does, because it is tried on the name of an element that has no text).
- An element is volatile only when a name matches it before and after: a text that stops being a relative time, or becomes one, is a change.
- An element with anything left out is never an "existing fault revealed": a new error on it counts as new.
- An entry with a field the tool does not know, without a reason, or with a reason that still starts "FILL IN" or "NEEDS APPROVAL" is refused.

**Suggestions.** The output suggests names and never applies them: one for each text that differed between two runs of a commit, and one for each text that changed between base and head in its digits only ("2 hours ago" to "3 hours ago"). The pattern is the text with every run of digits replaced by `\d+`. No suggestion is made for a text without a word in it. A person approves a name by copying it into `volatile` in the screen map and writing its reason.

**The share.** A run in which a volatile name matched an element before and after prints one line: the largest share of any one screen, with the screen and the size it was measured at. For a screen and size where no name matched, no share is recorded.

- What is counted: the elements named volatile. A named element counts whether it has a text before, after or neither. So a name that covers buttons whose text went, or cells that carry only an accessible name, is counted (a review of the volatile-name design found that it was not; corrected afterwards).
- Over what: the elements with a text or a volatile name. Each side of the comparison has its own number of them. The share is taken over the smaller of the two numbers, and never over less than the number of named elements.
- Texts that a change adds can lower the share; the code does not prevent it. A text added to the smaller side can raise the number the share is counted over (a review of the corrections to part-finding matching and the share: 40 texts added to the smaller side took a screen from 97.6%, flagged, to 49.4%, not flagged). A plain text added to the larger side can take a named element's pair; the named element is then matched on one side only and is not counted (a review of the sentences about the share: one such text took a screen from 30 of 31 to 29 of 31; with one such text for each named row no share was printed, and `--strict` passed where it had failed). A review of the share count and finding matching found a third way, which is corrected: the larger number was used, and 60 plain texts added by the change took a screen from 98% to 40%.
- Every printed line that gives the share says "elements with a text or a volatile name".

A limit of the flag: `--strict` can be dodged. Plain text added to the larger side can take a named element's pair, as above, and the share falls under the limit or is not printed. Nothing catches this today, and no test pins it. `--strict` stays provisional. Open item 1 in `docs/open-items.md`.

A limit of counting over the smaller side: it flags too much when one side has few texts. Before: 3 named buttons and 1 other text. After: the same 3 buttons and 97 new texts. The share is 3 of 4, 75%, and the screen is flagged, though 3% of what is on it after the change is named. Counted over the larger side it would be 3%, and then added texts could hide a wide name; of the two errors this one is the safe one. It is a flag, and it fails only with `--strict`. A test pins it.

The share is rounded to three places, and the rounded number is compared with 0.5. Over 0.5 after rounding, the screen is flagged "too broad"; that fails only with `--strict`. A share that rounds to 0.5 is not flagged: 40 of 80 is not, and 501 of 1,001 is not either. The 0.5 is provisional. There is no other limit, because nothing else is left out.

Limits:

- A real change of a text or a name on a named element is not seen. A line of an expect file that asks for it is then not met, and the run fails.
- Content that is equal in both runs of a pair and differs later (a relative time that moves on once an hour) is not found by second runs. It is suggested when only its digits changed between base and head.
- A named text that changes its own width between two runs ("9 minutes ago", "10 minutes ago") still makes a gap by its size. The cure is to fix the data.
- A volatile name is not covered by the lock on an expect file. It can only take a text and a name out of the comparison; but a name added after a comparison can hide such a change from the side-effect list. Every left-out element is listed in `unstable.json`.
- A volatile name is as wide as its matcher. A pattern that matches a control's name leaves that control's name out. Under half a screen nothing flags it.
- The tool cannot know which commit a run came from. That a second run is of the same commit is for whoever makes the runs to see to.
- `--findings-only` compares no captures, so it refuses a second run.

## 7. Limits

- Five sample points. An overlap that touches none of them is not seen as "covered". The checkers' own overlap rules still report it as a new finding.
- "Moved with its neighbours" excuses a new checker finding on an element that crossed the edge of the window when no measured value of it got worse. A fault the measures do not cover (spacing, alignment, an overlap between the sample points) is then missed on such an element.
- **The sort does not find causes.** Consequence and side effect are decided by the kind of measure, by containment and by document order. On the five real changes the reviewer found no difference among the side effects that the change did not intend: the count mostly shows how few elements the expect file names. No real change has yet shown the sort telling an unintended difference from an intended one.
- An element after an asked layout change that shrinks a lot (a button from 200 px to 60 px) is now a side effect and is listed with its sizes. It is not an error while it stays over the touch-target size, so the run still passes without `--strict`.
- A replaced screen is not compared. Errors on the new page from rules that may fail a run alone (a provisional list, `src/rule-policy.json`) are reported (36 on the 9509 page, the low-contrast texts among them); every other finding there is not, because it counts only when it is new and nothing says what is new. A page whose every text changed (a translation) also reads as replaced.
- The replaced limits rest on one replaced page. A page half rebuilt has not been seen. A capture with 9 texts is always compared and one with 10 can be replaced.
- Side effects that made nothing worse do not fail a run without `--strict`, and with 38 to 97 of them on a real change `--strict` fails every run. By a decision of the author that stays so: a button shrunk to 25 px, a text squeezed to no width, or a price that changed its text and colour on an unnamed element all pass by default. They are listed, grouped and largest first. Grouping helps where one cause gives one value (9511: 38 side effects in 1 line; 8802: 66 in 3) and little where each width gives another amount (9497: 53 in 31 lines).
- The order of the grouped list is rough: a colour that goes to none scores 255 and sorts above a 100 px move, and a new empty wrapper can sort above a button that shrank.
- A replaced screen that already had some of its fail-alone errors in the base still lists them. On 9509 the 36 errors sit on 18 elements (three checkers report the same texts). 25 of them, on 13 elements, are the contrast errors that the first comparison counted as new: tag names and descriptions of the new page. The other 11, on 5 elements, are the navigation labels, which had the same error on the old page; controls that went with the old page are not listed (10 on 9509). Two ordinary changes at once (a list reloaded and three times longer, an empty state that loads data) read as replaced; that fails closed, as a gap.
- The limits 0.5, 0.7 and 10 are not pinned by a test. A review of side-effect grouping and pattern expectations broke that code in 25 ways and the tests caught 17; tests were added for the 8 named survivors' subjects (errors in groups, `to`, worse under a pattern, the replaced gap in `verify`). The corrections made after that review were reviewed in turn: see the bullet below that begins "A review of the corrections to pattern expectations".
- `accept` has no upper limit on `count`, and the same line can be written twice. Accepted errors are always printed.
- Splitting one broad line into several no longer walks around the too-broad flag: the lines are also measured together (since 4 December 2026). Two ways around remain. An element line on a container names one element and still makes everything inside it "meant" for accept lines. And lines that name different screens, widths or themes are never added up: the share is per capture.
- A faulty change read backwards can be made to pass, with a clean `check`, only by an expect file that says `"direction": "worse"` and accepts every new error; all of that is printed.
- A review of the corrections to pattern expectations and of the `check` command broke the code added after the earlier review in 43 ways and the tests caught 24. On 4 December 2026 the two branches of the "worse" rule that could not be reached were removed (the diff calls an element worsened only when one of its changes is for the worse, so the rule is now one test: a change for the worse that no "worse" line answers is an error). Three of the 43 breaks aimed at those branches and were re-pointed at the rule that replaced them. A review of the combined share and the simplified "worse" rule then read those changes: two blockers (lines sharing an id were counted as one, which let a split pass and let a wrong line borrow another line's matches) and two should-fix findings (a line took elements by their state after the change; the sum was measured against the larger capture only). All four are fixed, with tests. The tests catch all 43 breaks of the first of these reviews and 22 of 23 further ones written from the second one's survivors; the one left cannot change a result. Of the reviewer's own 22 breaks the tests caught 10 before these fixes; they were not rerun by the reviewer afterwards. The fixes made after that second review were reviewed in turn; what that review found and left open is in a record not included here.
- `check` cannot test an `appears` line: its element is not there yet. A wrong matcher on such a line still shows only as `not-applied`.
- A pattern with values only (`from`, `to`) reaches every element on every screen that shows those values, intended or not. Name a region with it where the change has one.
- Nine ways of breaking the rules changed on 3 December 2026 (consequences, replaced screens, accept lines) were not caught by a test when an independent review checked them. Tests were added for the accept matcher, screens, width and count, for "inside a named element", and for the replaced measure on four ordinary changes; the exact limits (0.5, 0.7, 10) are still not pinned by a test.
- A control that went is judged by tag, role, name, text and id. A control that was renamed and moved at once reads as one gone and one appeared; the one gone fails `compare`.
- The consequence rules are geometry and document order. An unrelated element later in the document that happens to move by the same amount as its neighbour when a layout change was asked is called a consequence.
- Content pushed out of a box that hides overflow, with a scrolling box in between, is "out", not "cut", and never worse. A scrolling list whose own frame is cut by a card that hides overflow has rows nobody can reach, and they are missed. Not fixed; no test page has that shape.
- Bold text of 18.66 px counts as large text in WCAG; the capture does not record weight, so it is held to 4.5:1.
- Reordered elements with the same tag, role, name, text and stable id are paired and measured (since 4 December 2026); others read as gone and appeared.
- Contrast is measured for text only. An icon whose colour fades is "changed", never "worsened".
- A consequence is looked for after the asked element in the document. Neighbours displaced before it (a new button that pushes the buttons on its left) are called side effects.
- A new checker error always counts against the run, also when it describes an intended consequence (a list that now scrolls because a toolbar took a second row), unless the expect file accepts it by rule and element. Nothing checks that the reason given is true.
- The mouse is parked at the top-left corner after the setup step. An element that only shows on hover or focus is captured in its resting state.
- The rules were written after seeing the five Actual Budget changes they are tested on (`evidence/runs/README.md`), and the rules marked "compare review" after seeing the reviewer's seven made-up regressions. Neither is a held-out test.
- Rules with no test of their own, by the reviewer's reading: text cut by its box, the 3:1 target for large text, `matched: group`, the `screens`, `widths` and `themes` strictness of an expectation, every matcher except `id`, `text` and `name`, `direction`, `atLeast`, and the change kinds size, place, visibility and colour.

## 6c. A finding on a part of an element (added in later corrections)

Some checkers report the part of an element that is at fault (the strip of a row that lies under a fixed bar), not the element. Such a finding's box is no element's box, so it could not be placed, and it was compared by the start of the element's name. When a change renamed the element, a finding that was already there was counted as new.

**What a part is.** A finding is on a whole element when its box is that element's box: the four numbers differ by less than 2 px in all. Any other finding with a box is on a part. A box that differs from the element's by exactly 2 px is a part.

**Where a part is placed.** On its holder: the smallest element of its own run that carries its label and holds all of its box. The box may stick out by up to 1 px on a side. The same element of the other run is found by the captures, as for every other finding, never by its name.

**When two part-findings are the same.** Only when all of this holds:

- the rule and the checker are the same;
- they are on the same element (as paired by the captures);
- the reported part has the same size: the widths and the heights differ by at most 2 px in all;
- the part lies at the same place in its holder: its distance from the holder's left edge and from its top edge each differ by at most 2 px (a review of the share count and finding matching, its finding 3);
- the base finding has not already explained another head finding, and is not of a lower severity.

**A part-finding without such a partner is new.** It gets no excuse and no second way:

- not "moved": a new part-finding on a row that only moved, and crossed the edge of the window, is new (the blocker of a review of the share count and finding matching; an earlier version excused it);
- not "changed hands in a group": it neither takes that excuse nor pays for it;
- never "revealed";
- never the comparison by anchor, on either side. A head part-finding is not explained by a base finding with the same label, and a base part-finding explains no head finding by its label. An earlier version had such a fallback. A review of part-finding matching showed that it passed new errors, because an anchor compares the label and nothing else. It was removed in the version after.

Findings that cannot be placed at all, on a whole element or on a part, are compared with each other by anchor, as before.

Limits. Each limit in the two lists below is pinned by a test.

Old findings that are counted as new (false fails):

- **A part that can be placed on one side only.** Before the change the strip sticks 4 px out of its row and no element holds it; after, the row holds it (or the other way round). The old finding is counted as new. A review of the share count and finding matching found it (its finding 2); it stands.
- **The holder's edge moved and the part did not.** The row grew 10 px to the left and the strip is at the same place on the page. Its place in the row changed, so it is new.
- **A list moved under a fixed bar.** The covered strip stays where the bar is. It is now at another place in the same row, so it is new.
- **Another holder.** An element inside the row carries the row's label and holds the strip in one run; in the other run the row holds it. The two holders are not the same element, so it is new.
- **Only elements the capture names.** The holder must carry the finding's label. A clickable row with no role and no name of its own has none: its label is a text inside it. Its part-finding cannot be placed, and is compared by anchor. After a rename the old finding is counted as new.
- **`--findings-only`** reads no captures. Every finding has only its anchor there. After a rename, an old finding is counted as new.
- **A part that no element holds on either side** (it sticks out by more than 1 px) is compared by anchor. After a rename it is new.

New findings that are not counted as new (false passes):

- **A finding whose box is the box of a child element.** A checker reports the avatar inside a row, and the capture lists the avatar. The finding is then on a whole element, the avatar, not on a part of the row. Every excuse of section 5 can reach it. When the list moved and the avatar crossed the edge of the window, a new finding there is "present (matched: moved)". This is the standing design for findings on whole elements; it was not changed.
- **Two findings that cannot be placed** are the same when label, rule and checker agree. Nothing else is compared, as before.

Other:

- A holder is found by its label, cut at 40 characters. Two elements with the same first 40 characters that both hold the box: the smaller one is taken.

## 6d. Rules that are never an error

`src/rule-policy.json`, `warningOnly`: a rule listed there is recorded as a warning everywhere, also when it is new in a comparison. The author listed one rule on 4 December 2026, for now: the third-party rule about how a button's text wraps.

- An entry is one rule of one checker, written `checker/rule`. Another rule of that checker stays an error. The same rule id from another checker stays an error.
- The cap is applied when a run records a finding, and again when two saved runs are compared, on both runs. So a run saved before the rule was listed follows the list.
- The list of rules that may fail a run alone, and its `basis`, were computed by `harness/policy-proposal.mjs` on 8 December 2026 and entered in the file by hand. That script writes a proposal and does not write the file. The list is provisional: it is computed from one test set, the same one the tool is scored on.
- `mergePolicy` in `src/severity.ts` merges a computed list into the one on file. It keeps `warningOnly`, its note, `status` and `note` as they are in the file (a review of the share count and finding matching found that an earlier writer would have dropped `warningOnly`). `status` and `note` are written by hand: after a new list, read them again.
- A `warningOnly` that is not a list of texts is refused, and nothing is written.
