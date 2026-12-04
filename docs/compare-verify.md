# Compare on measured values, and verify against a stated intent

Round three, 3 December 2026. Code: `src/diff.ts`, `src/rundiff.ts`, `src/verify.ts`, `src/check.ts`. Formats: `schemas/diff.schema.json`, `expect.schema.json`, `workspace.schema.json`, `verify.schema.json`. Tests: `test/diff.test.ts` (pages in a browser) and `test/regressions.test.ts` (made-up captures, no browser).

Sections 3 to 6 were tightened after the round-three review showed seven regressions that passed. Each rule changed then is marked "review 4".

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

Elements are taken in document order. The longest common run of elements with the same tag, role, name, text and stable id (a hand-written id or a test id) is paired first; an element that says something counts four times a bare wrapper. A bare wrapper is keyed by the first element inside it that says something, so it stays with its content when a sibling is added before it. Between two paired elements, what is left on both sides is paired in order when the tags agree, which is how an element whose text changed stays the same element. An interactive element that lost all its text is still paired (review 4).

Not handled: an element that changed places in the document order is reported as gone and appeared.

## 4. Verdicts

| Verdict | Meaning |
|---|---|
| changed | A measured value differs and nothing got worse |
| moved | Only its place differs, and the paired element before or after it was displaced by the same amount |
| worsened | A measured value got worse |
| appeared | In the head capture only |
| gone | In the base capture only |

A gone element is marked `control` when it was interactive, had a name or text, and no element like it appeared elsewhere in the head capture (review 4). A control that went fails the run unless an expectation asks for it.

"Worse" is defined per measure and nowhere else:

| Measure | Worse when |
|---|---|
| Contrast | It dropped and is now under the target (4.5:1; 3:1 for text of 24 px and more) |
| Visibility | More points are covered or cut; opacity fell under 0.4; a text line sticks further out of the box that clips it |
| Box | It now reaches past the right edge of a page that scrolls sideways; it now starts before the left or the top edge of the page (review 4); an interactive target fell under the touch-target size |
| Name | An interactive element had a name or text and now has neither. The capture leaves `name` out when it equals the text, so the rule reads name or text (review 4) |
| Text, colour, role, points scrolled out | Never worse by themselves |

**Changed hands.** Inside a group that moved together, "covered" can pass from one element to another: the row under a fixed bar is now another row. Newly covered sample points are excused only as far as points of the same group stopped being covered **by the same element** (review 4: it used to count elements, under any covering element, so one point freed anywhere paid for a button covered at all five).

## 5. Findings on elements

Each checker finding is placed on the capture element with the same box. When a wrapper and the text inside it share a box, the finding goes to the element with text (review 4). Then:

| Status | When |
|---|---|
| present, matched `element` | The base has the same rule on the same element, and it was not much better there |
| present, matched `group` | The same rule left another element of the group that moved with it |
| present, matched `moved` | The element only moved with its neighbours, no measured value of it got worse, and more or less of it is now inside the window or its scrolling box (review 4: without the last condition any new error on a moved element was excused) |
| present, matched `anchor` | No element could be found for the finding; the old comparison by anchor was used |
| new | Everything else |

A contrast finding on an element whose measured contrast got worse is new even when the base had the same finding. That closes the hole left in round two for checkers that give no measured value.

A compare run fails on a worsened element, on a control that went, on a new finding a checker calls an error, and on any coverage gap. Runs without saved captures cannot be compared on measured values; that is a gap unless `--findings-only` asks for the old comparison.

## 6. Expect and verify

An expect file states the intended change (`samples/expect.sample.json`):

```json
{ "schema": "expect/0.1",
  "summary": "On narrow screens the Add button gets its own row.",
  "changes": [ { "id": "add-button-clear", "element": "add-button", "change": "visibility", "direction": "better", "widths": [520, 700] } ] }
```

- `element` is a product element named in the workspace file, or a matcher for the web client (role, name, text, test id, id, tag).
- `pattern` can stand in place of `element` and names many elements at once: a region (`within`, a matcher or a workspace element: that element and everything inside it), a property and its values (`from`, `to`, compared with the measured values of the asked `change`), or both. `{ "change": "colour", "pattern": { "from": "rgb(152, 161, 174)", "to": "rgb(77, 87, 104)" } }` names one colour token wherever it is read. `from` and `to` are read for colour, contrast, text, name and role only (contrast as a number, to 0.05; a colour matches the text colour or the background alike); with another kind the line is not checked, which is a gap. For `appears` and `goes` a pattern names the region element itself, as an element expectation does. An expectation gives an element or a pattern, not both.
- **Worse is never as asked unless the expectation says so (review 6).** An element that got worse, or a change for the worse on it, is a side-effect error even when an expectation or a pattern names it, unless that expectation has `"direction": "worse"`. Before this, one page-wide pattern with no direction made `verify` pass a regression that `compare` failed. A matcher field that is an empty string matches nothing.
- `change` is one of box, place, size, colour, contrast, text, name, role, visibility, appears, goes.
- `screens`, `widths` and `themes` are each strict when given: the change must show on every screen, width or theme listed. A dimension that is left out needs one: one screen, one width, one theme.

`verify` sorts every difference:

| Sort | Rule |
|---|---|
| as asked | An expectation names the element and the change |
| consequence | Only two kinds. (1) An element whose verdict is **moved** and whose only differences are its place and how much of it is scrolled out of view (review 5: a moved element that also faded was free) that is inside, around, under the same grandparent as, or after an element whose layout was asked to change. (2) An element that appeared inside an element asked to appear, or went inside an element asked to go; and, inside an element asked to change its text, an element that is not a control (review 5: a button that went there was free). |
| side effect | Everything else: a change in size, colour, text, name, role or visibility on an element no expectation names, wherever it is. It is a side-effect **error** when the element got worse, or when it is a control that went |
| not applied | An expectation that no difference answers |

An element that got worse is never a consequence. Every new error finding of a checker counts against the run; it is counted on its own (`newErrors`) and not sorted.

**Only "moved" is free (round four).** Before, a box that changed size after an asked layout change, and a colour that changed inside or like an asked colour, were consequences. Now the expectation has to name them. The price is more side effects on a real change: on the five Actual Budget changes the side effects went from 33, 0, 44, 60 and 2 to 53, 38, 97, 66 and 42 (9497, 9511, 9673, 8802, 9002). None of them is an error, so the runs still pass without `--strict`; with `--strict` none of the five passes until the expect file names those elements.

**The side-effect list is grouped (round five).** Side effects that share the same measures and the same before and after values are one line with a count: 38 icons that all took the same new colour are `x38  colour (text): … -> …`, with up to three examples. For a box the values compared are the amounts moved and resized, so 48 elements that all moved 35 px left are one line. The lines are ordered with errors first, then by the size of the change, then by count. Size is: pixels moved or resized; the largest difference in a colour channel, alpha counted as 0 to 255, and 255 when a colour appears or goes; contrast difference × 20; opacity difference × 255; points covered or scrolled out × 50; 300 for a text, name or role; the square root of its area for an element that appeared or went. These weights are a judgement, not measured. A text or name change shows both values, so two different edits are two lines. `verify.json` holds every group under `sideEffectGroups`; the command prints the first fifteen. A size or text change on a control no expectation names is still not a failure by default (owner's ruling, round five): a side effect fails only when it made something measurably worse, or with `--strict`.

**Expectations are written blind (owner's rule, round five).** An expect file is written from the change's own description by a session that has seen no run output, and is not edited afterwards. Results from an expect file that was corrected after a run are reported apart and named as such.

**Expectations are resolved against the capture before the change.** `check --expect <file> --before <run folder>` needs one run only. For each line it lists the screens and the elements the line names, with examples, and gives each line a status:

| Status | Meaning |
|---|---|
| `ok` | The line names elements that are there before the change |
| `expectation-error` | It names nothing, names nothing on a screen it lists, names a screen, width or theme that was not captured, or cannot be read (values for a kind that has none; element and pattern together). The command prints what each part of the matcher finds alone, and exits 1 |
| `too-broad` | It names more than 0.3 of the elements of a screen |
| `resolved-after` | The capture before the change cannot say: an `appears` line, or a pattern with only `to` |
| `already-there` | An `appears` line that names something already there |

`verify` does the same resolution on its base captures, and the two commands are tested to give the same answer. A line that names nothing before the change gets the result `expectation-error`, counted apart from `not-applied` (`expectationErrors` per client): the fault is in the expect file, not in the change. This is decided first: a line that names nothing before the change is an expectation error even when it matches after it. Both fail the run. An element is named by what it is before the change, as `check` lists it, so a text that changes is named by its old text with the new one in `text`. (For one round it was also named by what it is after the change; review 8 showed that a line could then take elements `check` never listed, and it was taken out.) Lines are told apart by their position in the file: two lines that share an id are a gap in `verify` and an expectation error in `check`. An `appears` line is resolved on the capture after the change; when nothing like it is there it is `not-applied`, because the run cannot tell a wrong matcher from a change that did not happen.

**Too broad.** A line that names more than 0.3 of a screen's elements (screens of 20 elements or more) is listed under `tooBroad` and printed. It fails the run only with `--strict`. Every kind of line is measured: element lines and patterns on the capture before the change, a pattern with only `to` on the elements it took, an accept line on the capture after the change.

**Too broad together.** One broad line split into several is still broad. On every capture the elements named by all the lines of the file (expectations and accept lines) are counted once each, and when two lines or more together name more than the same share, the capture is listed under `tooBroad` with the id `all lines together` and the ids of its lines. The sum is measured twice, against the capture before the change and against the capture after it (which also holds what appeared), and flagged when either is over the share. `check` lists the same under `combined` from the capture before the change alone, so it cannot count an `appears` line, a pattern with only `to`, or an accept line whose element comes with the change. It is a flag, and a failure with `--strict`, like a single line. On the saved Actual Budget runs it flags none of the second blind files and none of the files corrected after runs; it flags the two files that already had a too-broad line (a first blind file, and the file with the accept line for 9497).

Why 0.3. On the saved Actual Budget captures, over the lines of the three sets of expect files: lines that name single elements reach under 0.02 of a screen, one colour value reaches 0.11 to 0.15, and the navigation region of a small screen reaches 0.21. Above that come the accept line of `expect/9497-accepted.json` at 0.33 (every row wrapper of a table, written by the author after seeing the error), a whole list at 0.58, the main grid at 0.67, the whole table at 0.79 and the page root at 1.0. All of those are broad in fact: each names a container's whole content. 0.3 lies between the largest line that names what it means (0.21) and the smallest that names a whole container (0.33). It rests on about thirty lines of one app and is provisional.

**A new error on an element the change was meant to affect.** An element is "meant" when it sorted as asked or as a consequence, or is inside an element an expectation names. A new checker error on it fails the run like any other new error, and the line says so. The expect file can accept it:

```json
"accept": [{ "rule": "playwright-layout-inspector/scrollTrap", "element": { "selectorContains": "[data-testid=\"table\"] > div" }, "screens": ["rules"],
             "reason": "The list is shorter and scrolls inside the page. That is the intended layout." }]
```

An accept line needs the rule, the element, the screens and a reason; it can name widths. It reaches only an error of that rule on a meant element that matches, and it takes one error on each capture unless it sets `count` (review 5: a line with a broad matcher accepted every error on elements that had only moved). "Meant" is still wide: every element displaced after an asked element counts, and so does everything inside a named element, so naming the page root makes the whole page meant. An accepted error is listed under `acceptedErrors` and printed on every run; it is never dropped. An accept line that accepts nothing is a gap, and a gap fails the run.

**Screen replaced.** Two rates are taken for each capture pair. Text: how many of the texts and names of the capture that has fewer of them are also found in the other capture, in any order. Structure: how many elements of the larger capture were paired with an element of the other. A screen counts as replaced when the text rate is under 0.5 **and** the structure rate is under 0.7 (and the smaller capture has 10 texts or more). Then the diff lists no element for it, its findings are marked `not-compared`, `compare` and `verify` report the gap "screen replaced, comparison not meaningful" with the counts, and the client does not pass. Review 5 showed that the first measure (texts in the same order, over the larger capture, alone) called ordinary changes replaced: rows added below, the same rows re-sorted, a list reloaded with other rows, amounts changed beside kept labels. All four are compared now, with tests. Why these limits: in the saved runs 60 capture pairs score 1.0 on text and 0.99 or more on structure, and the two pairs of the one replaced page score 0.208 and 0.461. Nothing lies between, so the data does not pick the numbers: one half was taken for text, and 0.7 for structure because it is midway between 0.461 and 0.99. That is one replaced page, so the limits are provisional, and the gap line says so on every run. The rules that may fail a run alone are still applied to a replaced screen: their errors on the new page are listed under `replacedErrors` (`verify.json`) and counted in `verdict.replacedErrors` (`findings.json`), printed as "errors on replaced screens", as a plain run would report them and without a comparison with the base.

`verify` fails on: a change that was not applied; an expectation error; a side-effect error (an element that got worse, a control that went); a new error finding; a client in the workspace that was not checked; any coverage gap. With `--strict` any side effect fails, and so does any line, or all lines together, that is too broad.

## 7. Limits

- Five sample points. An overlap that touches none of them is not seen as "covered". The checkers' own overlap rules still report it as a new finding.
- "Moved with its neighbours" excuses a new checker finding on an element that crossed the edge of the window when no measured value of it got worse. A fault the measures do not cover (spacing, alignment, an overlap between the sample points) is then missed on such an element.
- **The sort does not find causes.** Consequence and side effect are decided by the kind of measure, by containment and by document order. On the five real changes the reviewer found no difference among the side effects that the change did not intend: the count mostly shows how few elements the expect file names. No real change has yet shown the sort telling an unintended difference from an intended one.
- An element after an asked layout change that shrinks a lot (a button from 200 px to 60 px) is now a side effect and is listed with its sizes. It is not an error while it stays over the touch-target size, so the run still passes without `--strict`.
- A replaced screen is not compared. Errors on the new page from rules that may fail a run alone are reported (36 on the 9509 page, the low-contrast texts among them); every other finding there is not, because it counts only when it is new and nothing says what is new. A page whose every text changed (a translation) also reads as replaced.
- The replaced limits rest on one replaced page. A page half rebuilt has not been seen. A capture with 9 texts is always compared and one with 10 can be replaced.
- Side effects that made nothing worse do not fail a run without `--strict`, and with 38 to 97 of them on a real change `--strict` fails every run. By the owner's ruling that stays so: a button shrunk to 25 px, a text squeezed to no width, or a price that changed its text and colour on an unnamed element all pass by default. They are listed, grouped and largest first. Grouping helps where one cause gives one value (9511: 38 side effects in 1 line; 8802: 66 in 3) and little where each width gives another amount (9497: 53 in 31 lines).
- The order of the grouped list is rough: a colour that goes to none scores 255 and sorts above a 100 px move, and a new empty wrapper can sort above a button that shrank.
- A replaced screen that already had some of its fail-alone errors in the base still lists them. On 9509 the 36 errors sit on 18 elements (three checkers report the same texts). 25 of them, on 13 elements, are the contrast errors that the first comparison counted as new: tag names and descriptions of the new page. The other 11, on 5 elements, are the navigation labels, which had the same error on the old page; controls that went with the old page are not listed (10 on 9509). Two ordinary changes at once (a list reloaded and three times longer, an empty state that loads data) read as replaced; that fails closed, as a gap.
- The limits 0.5, 0.7 and 10 are not pinned by a test. Review 6 broke the round-five code in 25 ways and the tests caught 17; tests were added for the 8 named survivors' subjects (errors in groups, `to`, worse under a pattern, the replaced gap in `verify`). Nobody has reviewed the corrections made after review 6.
- `accept` has no upper limit on `count`, and the same line can be written twice. Accepted errors are always printed.
- Splitting one broad line into several no longer walks around the too-broad flag: the lines are also measured together (round seven). Two ways around remain. An element line on a container names one element and still makes everything inside it "meant" for accept lines. And lines that name different screens, widths or themes are never added up: the share is per capture.
- A faulty change read backwards can be made to pass, with a clean `check`, only by an expect file that says `"direction": "worse"` and accepts every new error; all of that is printed.
- Review 7 broke the code added after review 6 in 43 ways and the tests caught 24. In round seven the two branches of the "worse" rule that could not be reached were removed (the diff calls an element worsened only when one of its changes is for the worse, so the rule is now one test: a change for the worse that no "worse" line answers is an error). Three of the 43 breaks aimed at those branches and were re-pointed at the rule that replaced them. Review 8 then read the round-seven changes: two blockers (lines sharing an id were counted as one, which let a split pass and let a wrong line borrow another line's matches) and two should-fix findings (a line took elements by their state after the change; the sum was measured against the larger capture only). All four are fixed, with tests. The tests catch all 43 breaks of review 7 and 22 of 23 further ones written from review 8's survivors; the one left cannot change a result. Of the reviewer's own 22 breaks the tests caught 10 before these fixes; they were not rerun by the reviewer afterwards. The fixes made after review 8 are not reviewed.
- `check` cannot test an `appears` line: its element is not there yet. A wrong matcher on such a line still shows only as `not-applied`.
- A pattern with values only (`from`, `to`) reaches every element on every screen that shows those values, intended or not. Name a region with it where the change has one.
- Nine ways of breaking the round-four rules were not caught by a test at review 5. Tests were added for the accept matcher, screens, width and count, for "inside a named element", and for the replaced measure on four ordinary changes; the exact limits (0.5, 0.7, 10) are still not pinned by a test.
- A control that went is judged by tag, role, name, text and id. A control that was renamed and moved at once reads as one gone and one appeared, and fails.
- The consequence rules are geometry and document order. An unrelated element later in the document that happens to move by the same amount as its neighbour when a layout change was asked is called a consequence.
- Content pushed out of a box that hides overflow, with a scrolling box in between, is "out", not "cut", and never worse. A scrolling list whose own frame is cut by a card that hides overflow has rows nobody can reach, and they are missed. Not fixed; no test page has that shape.
- Bold text of 18.66 px counts as large text in WCAG; the capture does not record weight, so it is held to 4.5:1.
- Reordered elements read as gone and appeared.
- Contrast is measured for text only. An icon whose colour fades is "changed", never "worsened".
- A consequence is looked for after the asked element in the document. Neighbours displaced before it (a new button that pushes the buttons on its left) are called side effects.
- A new checker error always counts against the run, also when it describes an intended consequence (a list that now scrolls because a toolbar took a second row), unless the expect file accepts it by rule and element. Nothing checks that the reason given is true.
- The mouse is parked at the top-left corner after the setup step. An element that only shows on hover or focus is captured in its resting state.
- The rules were written after seeing the five Actual Budget changes they are tested on (`evidence/runs/README.md`), and the review-4 rules after seeing the reviewer's seven made-up regressions. Neither is a held-out test.
- Rules with no test of their own, by the reviewer's reading: the right-edge and touch-target rules for box, text cut by its box, opacity under 0.4, role change, the 3:1 target for large text, `matched: group`, the `screens`, `widths` and `themes` strictness of an expectation, every matcher except `id`, `text` and `name`, `direction`, `atLeast`, and the change kinds size, place, visibility and colour.
