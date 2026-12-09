# Comparison on eight real changes: both apps again, fresh blind files, 4 December 2026

Eight real changes on two open-source apps (five on Actual Budget, three on Apache Superset), each captured four times: the commit before the change twice and the commit after it twice. All runs local, network closed before the first page load, one browser at a time. The expect files were written by two sessions that saw no run output, and were each locked by the tool before the capture after their own change was started.

## 1. What was run

| Change | App | Screens | Widths | Blind lines |
|---|---|---|---|---|
| 46830 navbar covers the page header under 820 px | Superset | 4 | 790, 1200 | 4 |
| 46222 two buttons touch | Superset | 2 | 700, 1280 | 1 |
| 46235 switch with no name, inside a button | Superset | 1 | 390, 1440 | 2 |
| 9497 search box covers the add button | Actual Budget | 4 | 520, 600, 700 | 2 |
| 9511 faint zero amounts | Actual Budget | 1 | 390, 1440 | 2 |
| 9673 colours under the contrast targets | Actual Budget | 3 | 390, 1440 | 6 |
| 8802 notifications button added | Actual Budget | 3 | 700, 1440 | 1 |
| 9002 size presets | Actual Budget | 2 | 390, 1440 | 1 |

32 runs were kept. Two more were discarded and taken again because one screen timed out in set-up (9497, once before and once after the change); both discarded runs are kept beside the ones used. The run outputs and the scripts of these runs are kept outside this repository.

## 2. The same commit twice, at the widths of the change runs

| Change | Before the change: elements that differ, new findings | After the change: elements that differ, new findings |
|---|---|---|
| 46830 | 0, 0 | **220**, 0 |
| 46222 | 0, 0 | 0, 0 |
| 46235 | 0, 0 | 0, 0 |
| 9497, 9511, 9673, 8802, 9002 | 0, 0 | 0, 0 |

The 220 are one text on three list screens, written by the server: "2 hours ago" in one run and "3 hours ago" in the next. Nothing was pinned this time.

## 3. Content that differs with no change

Superset writes relative times on the server ("2 hours ago"). In the earlier Superset runs (`docs/second-app-superset.md`) they were set to one date by hand; this time nothing was pinned, and the runs were compared with a rule that finds such content from the two runs of a commit. That rule was later replaced by the design in `docs/compare-verify.md`, section 6b, and **is not in this repository**. It does not decide any result below: all 33 comparisons of section 4 were made again with the tool as it is here, without the rule, and every verdict, every count of worsened elements, controls gone, new errors and new warnings, and every line met or not met is the same.

What the relative times do change is the count of changed elements. On 46830 the hour moved on between the two runs after the change: 220 texts differ between them. The comparisons of section 4 use the first run of each commit, and those two agree. On 46222 and 46235 the hour moved on between the runs before and the runs after: 88 of the 90 changed elements on 46222 and 20 of the 40 on 46235 are that text. A changed text on an element no line names does not fail a run, so the verdicts stand, but the text is counted among the side effects: 88 of the 92 on 46222 and 10 of the 439 on 46235.

## 4. Results

`compare` needs no expect file. `verify` used the locked blind file. "Reverse" swaps the two commits, so the fix is read as if it were the fault.

| Change | `compare` forwards | `compare` reverse | `verify` forwards, blind | `verify` reverse |
|---|---|---|---|---|
| 46830 | pass; 12 existing faults revealed | **fail**: 30 worsened, 145 new errors | **fail**: 2 of 4 lines not met; 0 new errors | fail: 4 of 4 lines not met, 30 worse, 145 new errors |
| 46222 | pass | **pass: not caught**; 2 new warnings name it | pass | fail: the line is not met; 0 errors |
| 46235 | fail: 2 controls gone (the wrapping button the change removes on purpose) | **fail**: 5 worsened, 10 new errors | pass | fail: lines not met, 5 worse, 10 new errors |
| 9497 | fail: 1 new error | **fail**: 7 worsened, 30 new errors | **fail outright**: 1 new error. **Passed with an accepted error** after one line added after review | fail: both lines not met, 7 worse, 30 new errors |
| 9511 | pass | **fail**: 16 worsened, 35 new errors | pass | fail |
| 9673 | pass | **fail**: 21 worsened, 34 new errors | pass | fail |
| 8802 | pass; 25 new warnings | fail: 6 controls gone | pass | fail |
| 9002 | pass | pass | pass | fail: the line is not met |

Without an expect file, 6 of the 8 good changes pass `compare` forwards. 46235 fails because the change removes a control on purpose, and 9497 on its one new error. On 46235 in reverse, 6 of the 10 errors and 2 of the 5 worsened elements are on the fault; the rest are by-products (label contrast, one covered text). Side effects that made nothing worse are not in the table: 439 on 46235, 92 on 46222, 89 on 46830, 40 to 66 on the Actual Budget changes.

### The two bars

| Bar | Actual Budget | Superset |
|---|---|---|
| Faulty changes in reverse fail, for the right reason (`compare`) | 3 of 3 | **2 of 3** |
| The same with the blind file (`verify`) | 3 of 3 | 3 of 3 |
| Good changes pass forwards with blind files | **4 of 5 outright**; the fifth passed with an accepted error | **2 of 3** |

- **46222 is still not caught by `compare`.** The tool sees the touching buttons and reports them as two new warnings (`renderlint/cramped-control`). `verify` fails it in reverse because the blind line states a direction (the button group gets wider) and the reverse goes the other way.
- **46830 fails forwards: the description and the result disagree.** By a decision of the author this is recorded as a finding about the change, not as an error of the tool. Two of its four blind lines state a direction the measurement does not show: the file says the navigation bar gets larger and the page moves down. The two elements it names for that (the bar and the page's main region) did not change their boxes at all; what was measured is the list of menu items inside the bar getting 76 px shorter (114 to 38) and its items moving up 38 px. So the change as its description words it is not what the captures show. The other two lines (the two covered controls are uncovered) are met. The 12 low-contrast errors that failed this change in the earlier Superset runs are now reported as existing faults revealed, and do not fail.
- **9497** fails outright on one new error, and the error is a real layout change, not a miscount: at 700 px on the rules page the filter box wraps to a second row, the list gets 18 px shorter (437 to 419) and now scrolls inside the page. With one accept line added after the comparison the result is "passed with an accepted error (not a clean pass)"; the output marks the line "accepted after review, not named in the expectation". Naming the element took three tries: the checker's finding and the capture name the same element by different selectors. By a decision of the author the result stays "passed with an accepted error". Stated plainly: **the tool found a real side effect in a merged change.** The fix for the covered add button makes the list on the rules page 18 px shorter at 700 px wide, and the list then scrolls inside the page. Nothing in the change's description mentions it.

### Direction

No blind line is met with its change reversed. Of the 19 lines, 17 are met forwards and fail reversed (15 not met, 2 refused as expectation errors because the element they name is not there in the reversed order). The other two, both on 46830, fail forwards as well, so they show nothing about direction.

The first run of this showed one line still met in reverse: 9497's "the search box gets smaller". Forwards the box gets smaller on 8 of 12 captures and larger on 1; reversed, that one capture met the line. A rule was added after seeing this: a direction is not met when the named elements changed the other way on more captures than the asked way. The expect file was not touched.

## 5. New warnings on good and faulty changes

Counted with `compare` from the saved captures of these runs.

| Good change, forwards | New warnings | Rules |
|---|---|---|
| 46830, 46222, 9511, 9673, 9002 | 0 | |
| 9497 | 1 | accidental scrollbar |
| 46235 | 15 | collision 11, container overflow 2, touch target 2 |
| 8802 | 25 | collision 25 |

| Faulty change, in reverse | New warnings | Rules |
|---|---|---|
| 9511 | 0 | |
| 46222 | 2 | cramped control 2 |
| 9673 | 5 | contrast 5 |
| 46235 | 13 | contrast 8, container overflow 2, unlabelled control 2, collision 1 |
| 9497 | 24 | collision 20, occlusion 3, accidental scrollbar 1 |
| 46830 | 485 | collision 474, tap target 10, occlusion 1 |

Three of eight good changes show new warnings (41 in all); five of six faulty ones do. A rule that fails on any new warning would fail three good changes. The collision rule alone accounts for 36 of the 41 on good changes; without it, one good change shows 1 and another 4. The one fault only a warning names (46222) is named by a rule that fires on no good change.

## 6. Blindness

| Change | Locked | The run after the change started |
|---|---|---|
| 46830 | 10:18:40 | 10:19:02 |
| 46222 | 10:18:41 | 10:29:03 |
| 46235 | 10:18:41 | 10:34:03 |
| 9497 | 10:22:22 | 10:57:26 (the run used; the discarded one started 10:35:25) |
| 9511 | 10:22:23 | 10:40:34 |
| 9673 | 10:22:23 | 10:42:32 |
| 8802 | 10:22:23 | 10:46:31 |
| 9002 | 10:22:24 | 10:51:10 |

Times are UTC on one machine. Every forward `verify` ran with `--blind` and reported the lock as valid. The capture script of these runs (not in this repository) refuses to start a run after a change when its lock file is missing.

What this does not show:

- The locks are per change. The five Actual Budget files were written between 10:19 and 10:22, while the first Superset run after a change (46830) had been running since 10:19:02. No Actual Budget run after a change existed then.
- The briefs gave the writers the screens and widths of the runs, and those were chosen by someone who knew where each change shows.

- The lock proves the order of two moments. It does not prove what the two writing sessions had read. Their briefs told them to read only the change's description and diff; results of earlier runs for the same changes were on the same disk.
- Both sessions could try their lines with `check` against the capture before the change (10 and 12 tries). That is allowed: it shows what a line names, not what changed.
- One session listed the output folder and saw the other files' names.

## 6a. Two caveats

1. **The direction rule was added after a result.** "A direction is not met when the named elements changed the other way on more captures than the asked way" was written after the first rerun showed one blind line still met with its change reversed (section 4, Direction), on the change where that was seen. The expect file was not touched, but the rule is fitted to one failure. "No blind line is met reversed" is therefore a result the rule was made to give on these eight changes, not a held-out test of it.
2. **The lock proves an order, not blindness.** It shows that each expect file was fixed before the run after its own change started, on one machine's clock. It does not show what the two writing sessions had read: results of earlier runs for the same eight changes were on the same disk, the briefs gave the screens and widths (chosen by someone who knew where each change shows), the locks are per change (five files were written while another change's run after the change was already going), and the lock file has no signature.

## 7. Steps taken by hand

| Step | Cost |
|---|---|
| Two runs discarded for a set-up timeout | Taken again; about 2 minutes each |
| The accept line for 9497 | Three tries to name the element |
| The comparison script (not in this repository) | Written once; every comparison above comes from it |
| The local Superset data | The pinned timestamps of the earlier Superset runs were taken out again by hand |

## 8. Limits

- Two apps, eight changes, one machine, one browser engine.
- "Existing fault revealed" has fired on one change (46830). Two independent reviews (of page order, direction, unstable content and the lock, and of their first corrections) found cases where it sets apart an error that nothing measured explains.
- A control that moved, was renamed and broke is read as one control gone and one appeared; only a checker finding fails it.
- The rule on direction over captures was added after its failure was seen on 9497.
- The tool changes made for these runs were reviewed three times by independent sessions, and each review returned "not ready". Most of what they found was in the rule for content that differs with no change, which is not in this repository. What they found in page order, direction and the lock is fixed or stated as a limit in `docs/compare-verify.md`, section 6a. The last of those fixes were not reviewed again.
