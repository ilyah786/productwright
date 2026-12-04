# The method repeated on a second app: Apache Superset

4 December 2026, round seven. App: Apache Superset (github.com/apache/superset, Apache-2.0). Every browser run was made with the network closed for both the app's server and the browser, and with `--repeatable`. Set-up (clone, install, build, example data, pull-request texts) used the network. Raw outputs are in a scratch folder and are not in this repository.

## 1. Why Superset and not Cal.diy

Superset was chosen without trying Cal.diy, on what each needs to run with the network closed:

| | Superset | Cal.diy |
|---|---|---|
| Database | SQLite files, no server | A PostgreSQL server |
| Sign-in | One form, one local admin | Its own accounts, plus settings for outside calendar, mail and payment services |
| Runtimes | Python 3.11 (on the machine) and Node 24 (installed) | Node and a large workspace build |
| Data | Example dashboards, charts and datasets load with one command | A seed script |

Cal.diy may well run offline too; that was not tested.

## 2. Same commit twice

Frontend build `468cb797`, screens home, dashboards, charts, datasets and databases, widths 390 and 1440, light theme. Two fresh runs each; the second is compared with the first.

| Measures | Findings | Marked new | New errors | Elements that differ |
|---|---|---|---|---|
| None | 17,477 | 2 | 0 | 244 |
| `--repeatable` (outside requests refused, clock frozen, randomness seeded) | 17,477 | 1 | 0 | 244 |
| `--repeatable`, and every timestamp in the app's local data set to one old date | 17,484 | **0** | **0** | **0** |

- All 244 differing elements were one text: "N minutes ago". Superset writes it on the server, from the server's clock, so freezing the browser's clock does not reach it.
- The tool's measures alone changed nothing here: this app has no random demo data. What made the runs equal was a change to the app's data, made by hand.
- The new findings (2, then 1) were layout-shift values that moved between runs; none was counted as a new error.
- Rows 2 and 3 differ by more than the pinning: a feature flag was added to the configuration at the same time, and the element counts of two screens changed with it.
- **Not measured:** the same commit twice at the widths and screens of the change runs below (790, 1200, 700, 1280; saved queries). The clean row covers 390 and 1440 only.

## 3. The three changes

All three are fixes merged into Superset's main branch between 19 November and 4 December 2026. The server stayed at commit `47928324`; only the built frontend changed between "before" (the fix's parent) and "after".

| Pull request | What it fixes | Before → after | Screens | Widths |
|---|---|---|---|---|
| 46830 | Below about 820 px the wrapped main navbar covered the page header | `4db989ba` → `a3ed4f11` | dashboards, charts, datasets, savedqueries | 790, 1200 |
| 46222 | "Bulk select" and "New" touched on the Datasets list (needs a feature flag) | `a2df08a8` → `2b559afd` | datasets, databases | 700, 1280 |
| 46235 | The Thumbnails switch on Home had no accessible name and sat inside a button (needs a feature flag) | `83ae0767` → `468cb797` | home | 390, 1440 |

## 4. Read in reverse: fixed commit as base, faulty parent as head (`compare`)

| Pull request | Verdict | Worsened elements | New errors | Read by hand |
|---|---|---|---|---|
| 46830 | **fail** | 30 | 146 | 145 on the navbar items and on the title and buttons they cover, at 790 px on all four screens: collisions, overlaps, covered controls. 1 is a layout-shift error (0.47, limit 0.1) on the list container of one screen. Both commits are over the limit at 790 px on all four screens, so this one is most likely noise, not the fault |
| 46222 | **pass: not caught** | 0 | 0 | The fault is seen and does not fail. Two new findings, one at each width, say "these controls touch" on the New button: the right element for the right reason, at the level of a warning. The measured boxes show the 8 px |
| 46235 | **fail** | 5 | 10 | 6 name the fault: a switch with no name (2), a control nested in a control (4). 4 are contrast errors on the "Thumbnails" label, which is a link-coloured button text in the faulty commit: the right element for another reason |

**Bar: all three faulty changes fail. Result: 2 of 3.**

"New errors" here counts findings the checkers themselves call errors and that may fail a run. By the tool's own severity scale most of them are warnings: 145 of the 146, and 6 of the 10.

Read forwards with no expect file, `compare` fails two of the three good changes: 46830 on the 12 new errors explained below, and 46235 on "2 controls gone" (the button around the switch, removed on purpose). 46222 passes.

## 5. Read forwards with blind expect files (`verify`)

A separate session wrote the three files from each change's commit message, pull-request description and source diff, and the output of `check` on the capture before the change. It ran `check` 8 times and used 8 throwaway lines to learn what is on the screens, all listed in its notes. **How blind it was.** The brief told the session to open nothing but its own folder, and the `check` wrapper reads only the capture before the change. But every capture after the change and all six `compare` outputs were already on disk, in the folder the wrapper names, about a minute before the session wrote its first file. Nothing enforced the brief and no log of the session was kept. So "blind" rests on the instruction, not on proof. The count of `check` runs and probe lines comes from the session's own notes only. The files were not edited after `verify` ran (file times and checksums agree). They were locked and not edited (`demo/superset/expect-blind/`, with their checksums). The brief there is verbatim; the descriptions, diffs, captures and the `check.sh` wrapper it points to are not in this repository.

| Pull request | Verdict | Expectations met | As asked | Consequences | Side effects | In lines | Made something worse | New errors | Too broad |
|---|---|---|---|---|---|---|---|---|---|
| 46830 | **fail** | 4 of 4 | 66 | 0 | 28 | 4 | 0 | 12 | 0 |
| 46222 | pass | 2 of 2 | 22 | 0 | 0 | 0 | 0 | 0 | 0 |
| 46235 | pass | 2 of 2 | 2 | 8 | 429 | 11 | 0 | 0 | 0 |

**Bar: all three good changes pass. Result: 2 of 3.**

- **Why 46830 fails.** The 12 new errors are low contrast on the "Bulk select" button and the primary button beside it, at 790 px on three screens. The same buttons have the same errors at 1200 px in both commits. At 790 px the navbar covered them before the fix, and two of the three checkers do not report contrast on a covered element. The fix uncovered an old fault; it did not make one. The run cannot tell the two apart, although the captures hold what would be needed (same element, same colours, covered before). The errors are on elements the expect file does not name, so no accept line applies.
- **"Expectations met" does not mean the direction was right.** Four of the eight lines are also met with base and head swapped, because they ask for any change of size or box. The 46830 file says the navbar grows and pushes the page down; the measured change is the menu list going from 114 px to 38 px high with the page content where it was. Its lines are met all the same. The 46222 file cannot say that a gap opens; its line is met by the gap closing too.
- **46235's 429 side effects**: 409 elements moved 22 px and 11 changed size by 22 px at 390 px, when the button around the switch went. Six are the "Thumbnails" label and its wrappers changing colour from link blue to near-black, a visible change the pull-request description says does not happen. A `goes` line does not make what moves after it a consequence. None made anything worse, so the run passes.
- No line, and no file as a whole, is too broad.

The same files with base and head swapped:

| Pull request | Verdict | Made something worse | New errors | Not applied | Expectation errors | Fails on the regression itself |
|---|---|---|---|---|---|---|
| 46830 | fail | 30 | 146 | 2 | 0 | yes |
| 46222 | fail | 0 | 0 | 0 | 1 | **no**: only because one line names an element that is not there in the swapped order |
| 46235 | fail | 5 | 10 | 0 | 1 | yes |

**Bar: the three faulty changes in reverse still fail. Result: 3 of 3 fail, 2 of 3 for the right reason.** By the rule that a finding for the wrong reason is not a catch, this is 2 of 3.

## 6. Every manual step

In the order they were taken. "Network" marks the steps that needed it.

1. Chose three fixes by reading the commit log for changes to layout, spacing and accessible names on pages that need no chart drawing.
2. Cloned the repository with its history and file contents on demand. Network.
3. Read the versions the app requires: Python 3.11 or later, Node 24. Installed Node 24; the machine had 22. Network.
4. Made a Python environment and installed the server's pinned requirements and the package itself. Network.
5. Wrote a local configuration: a test-only secret, SQLite paths, and the feature flag one fix needs. Added a second flag later, when the second fix's description said it needs one.
6. Created the metadata database, a local admin with a generated password (kept in a local file, never printed), and the default roles.
7. Loaded the example data: 157 s. Network.
8. Found that the three fixes use two lockfiles. Made two checkouts, installed each once with install scripts off (about a minute each), and built six frontends (15 to 36 s each). Network for the installs.
9. Decided to hold the server at one commit and swap only the built frontend, by a link that the driver changes before each start. The server reads its asset list at start, so it is restarted for every build.
10. Ran `map`: it found 0 screens. Wrote the screen list by hand from the route table.
11. Wrote the sign-in step. The first version waited for an element that is in the page and hidden, and timed out. Wrote a one-off script to print what the login page holds; rewrote the step to decide by the address.
12. First capture: the home address in the hand-written list redirects. The run reported it as a gap; corrected the address.
13. Refused the app's one outside address (a telemetry pixel) in the sign-in step. The sandbox already blocked it.
14. Ran the same build twice and compared: 244 elements differed. Read the differences, found the server-side "N minutes ago", and set every timestamp in the app's local database to one date with a small script (a copy of the database was kept).
15. Read the three pull-request descriptions to choose screens and widths (790, 700, 390), and found the second feature flag there. Network.
16. Added the saved-queries screen, which the navbar fix's description uses.
17. Ran six captures, one at a time: the browser is shared on this machine and every run waits its turn.
18. Saved each fix's description and diff for the blind session, wrote its brief, and locked its files.
19. Ran `compare` six times and `verify` six times by typed commands; no script for them was kept.
20. Read every new error of the reverse runs by hand against the pull requests.

Found on the way and not fixed:

- The wait in the hand-written sign-in step names an element that never comes on list pages. Each of those captures took about a minute instead of about 8 s. The captures are complete; the time was wasted and nothing reported it.
- Superset marks its elements with `data-test`. The tool reads `data-testid` only, so no element in these captures has a test id, and the blind session had to name elements by role, name and position in the page.

## 7. Limits

- Three fixes, one app, one blind session, one pair of runs each.
- The blind session's blindness was not enforced (section 5). Next time the expect files are written before the capture after the change exists.
- No same-commit baseline at the widths and screens of the change runs (section 2). At least one of the 146 reverse errors looks like noise.
- Every capture has six console errors from a local file the app asks for and the build does not hold (its service worker).
- The fixes were chosen by the author of the tool, for being visible on pages that are easy to reach. Nothing here measures charts, dashboards, SQL Lab or any state behind a click.
- The server was newer than the two oldest frontends by two weeks. The pages loaded and listed their data; a mismatch that changes a page without breaking it would not have been noticed.
- The clean result of section 2 holds for five screens after the data was pinned. The pinning script was written for this app.
- "Read by hand" was done by the author of the tool, against the pull-request texts, not against screenshots.
