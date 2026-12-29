# How it is built

One page for someone about to read or change the code. How each verdict is decided is in [`compare-verify.md`](compare-verify.md).

## The path of one check

```mermaid
flowchart TD
  app["Your app, before and after the change"] --> run["run<br/>src/runner.ts"]
  map["Screen map<br/>src/screens.ts"] --> run
  run --> cap["Captures<br/>what was measured on each element"]
  run --> find["findings.json<br/>what the checkers said, and the gaps"]
  cap --> pair["Pair the elements, list the differences<br/>src/rundiff.ts, src/diff.ts"]
  pair --> stab["Leave out the texts named volatile<br/>src/unstable.ts"]
  stab --> cmp["Place the findings on the pairs: new or already there<br/>src/compare.ts"]
  find --> cmp
  cmp --> out1["compare<br/>worsened, gone, new errors"]
  cmp --> ver["Sort each difference against the intent<br/>src/verify.ts"]
  expect["Expect file<br/>what the change was meant to do"] --> ver
  ver --> out2["verify<br/>as asked, consequence, side effect, not applied"]
```

1. **Run.** `src/runner.ts` opens every screen at every width, text size and theme, each in a fresh browser context. `src/capture.ts` measures the elements and writes a capture. The checkers then add their findings. This is done once for the commit before the change and once for the commit after it.
2. **Pair.** `src/diff.ts` decides which element of one capture is which element of the other, and lists what differs between the two. `src/rundiff.ts` does that for every capture of the two runs.
3. **Leave out.** `src/unstable.ts` takes out the texts a person named volatile, such as a clock. It also compares two runs of one commit, when they are given.
4. **Compare.** `src/compare.ts` places each finding on its element and marks it new or already there.
5. **Verify.** `src/verify.ts` sorts every difference against the expect file.

`compare` stops after step 4. Only step 1 opens a browser: steps 2 to 5 read saved files, so they can be run again, and tested with made-up captures.

## Ideas the code rests on

- **Measuring is apart from judging.** A capture holds numbers and texts, no opinion. A new rule that reads captures needs no new code in the page.
- **What could not be checked is a failure.** Anything that stops a screen from being measured or compared is pushed to `coverage.gaps`, and a gap fails the run. New code must do the same and never skip quietly.
- **A checker's word is kept.** Each finding has `checkerSeverity`, what the checker said, and `severity`, what a plain run acts on. `src/severity.ts` and `src/rule-policy.json` stand between the two. A comparison reads the first, a plain run the second.
- **No model takes part.** Verdicts are geometry, colour arithmetic and text comparison.
- **The main formats have a schema** in `schemas/`, and `src/validate.ts` checks a file against it. An expect file is checked before it is used, and a verify file before it is written.

## Where to change what

| To change | Look in |
|---|---|
| What is measured on an element | `src/capture.ts`, and `schemas/capture.schema.json` |
| When two elements are the same one | `matchElements` in `src/diff.ts` |
| What counts as worse | `changesOf` in `src/diff.ts` |
| What an expect line can say | `src/verify.ts`, and `schemas/expect.schema.json` |
| A rule of the tool's own | `src/checkers/record-rules.ts` |
| Another checker | A new file in `src/checkers/`, added to the list in `src/checkers/index.ts` |
| How the screens of an app are found, or chosen from a diff | `src/screens.ts` |
| A fixed clock and seeded randomness | `src/repeat.ts` |
| A command or an option | `src/cli.ts` |

A checker has one or both of two functions: `judge` reads the capture only, and `inspect` gets the live page. The type is `Checker` in `src/types.ts`.

`harness/` and `evidence/` are not used by the tool. They measure it, and other checkers, on the test set.
