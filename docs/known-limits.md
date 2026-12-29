# Known limits

Every way known today that this tool can let a real fault pass, or fail a good change. One row each.

- "Found by" names the run that found it, or the independent review that found it, by what that review checked. The full texts of the reviews are not in this repository.
- "Does a test pin it?" says whether a test in `test/` holds the behaviour described. "Not known" means nobody has checked.
- A row is a limit, not a plan. Nothing here is promised to be corrected.
- Some rows are about the `first-run` command and the read-only page. Both were written while the tool was built and are not included in this repository. Their rows are kept so that the list is whole.

Limits of single rules and their reasons are in `docs/compare-verify.md` (sections 6a to 6d and 7). Open faults that have a number are in `docs/open-items.md`.

## A real fault can pass

| # | The limit | Found by | Applies to | Does a test pin it? |
|---|---|---|---|---|
| 1 | A fault that only a new warning names does not fail (Superset 46222) | The runs of 4 December 2026 on eight changes; a decision by the author | This repository | Not known |
| 2 | A control that moved, was renamed and broke reads as one gone, one appeared | Review of page order, direction, unstable content and the lock | This repository | Not known |
| 3 | A control with no name and no stable id that moved and broke | Review of page order, direction, unstable content and the lock | This repository | Not known |
| 4 | "Existing fault revealed" can set apart an error nothing measured explains | Reviews of page order and unstable content, and of their first corrections | This repository | Not known |
| 5 | Any colour property answers a colour line of an expect file | Review of the corrections made after the review of page order, direction, unstable content and the lock | This repository | Not known |
| 6 | A direction on box or place binds one axis only | Review of page order, direction, unstable content and the lock | This repository | Not known |
| 7 | Direction rule counts captures; fitted to one failure, no held-out test | The runs of 4 December 2026 on eight changes | This repository | The rule: yes. On changes it was not written for: no |
| 8 | One expect line's breadth is measured against the before capture only | Review of the fixes to how expect lines are measured | This repository | No |
| 9 | "Moved with its neighbours" excuses a new finding on an element that crossed the window edge | Stated since it was built | This repository | Not known |
| 10 | A new finding whose box is a child's box, on a list that moved, reads "present (moved)" | Review of part-finding matching and the share | This repository | Yes |
| 11 | A finding whose box equals another element's box is placed on that element whatever its label | Review of the corrections to part-finding matching and the share | This repository | No |
| 12 | Two findings that cannot be placed count as the same on label, rule, checker, severity, count | Review of the sentences about the share | This repository | Yes |
| 13 | Compared by anchor with only the label: a new error reads "present", exit 0 | Review of part-finding matching and the share | Corrected in this version: a finding on part of an element is never compared by anchor. | Yes |
| 14 | An overlap that touches none of five sample points is not "covered" | Stated since it was built | This repository | Not known |
| 15 | Side effects that made nothing worse pass without `--strict` | A decision by the author | This repository | Not known |
| 16 | A replaced screen is not compared; limits 0.5, 0.7, 10, all provisional | Stated since it was built | This repository | No |
| 17 | `accept` has no upper limit on count; nothing checks the reason | Stated since it was built | This repository | Not known |
| 18 | An element line on a container makes everything inside "meant" | Review of the combined share and the "worse" rule | This repository | Not known |
| 19 | A pattern with values only reaches every element with those values | Stated since it was built | This repository | Not known |
| 20 | Rows of a scrolling list cut by a card that hides overflow are missed | Stated since it was built | This repository | No |
| 21 | Contrast is measured for text only; a fading icon is never "worsened" | Stated since it was built | This repository | Not known |
| 22 | Hover and focus states are not captured | Stated since it was built | This repository | Not known |
| 23 | The lock proves order on one clock, not blindness; it is unsigned | Review of page order, direction, unstable content and the lock | This repository | Not known |
| 24 | Unstable content equal in both runs of a pair but different an hour later | The runs of 4 December 2026 on eight changes | This repository | Not known |
| 25 | A real change of text or name on an element named volatile is not seen | Review of the volatile-name design | This repository | Not known |
| 26 | A volatile name is not covered by the lock | Stated since it was built | This repository | Not known |
| 27 | A volatile name as wide as its matcher; under half a screen nothing flags it | Stated since it was built | This repository | Not known |
| 28 | Share: texts added to the smaller side take a screen from flagged to not flagged | Review of the corrections to part-finding matching and the share | This repository | Not known |
| 29 | Share: plain text on the larger side takes named elements' pairs; `--strict` dodged | Review of the sentences about the share | Corrected in this version: names are counted on each side, not over the pairs (section 6b of `compare-verify.md`). | Yes |
| 30 | Share rounded before the 0.5 test: 501 of 1,001 not flagged (the 0.5 is provisional) | Review of the sentences about the share | This repository | No |
| 31 | Differences between two runs of one commit that make no gap (selector, clip, window size, others) | Review of the volatile-name design | This repository | Not known |
| 32 | A second run of the wrong commit is accepted | Reviews of the corrections made after the review of page order, direction, unstable content and the lock, and of the cut-back unstable-content rule | This repository | Not known |
| 33 | The wrap rule only warns, so a real wrap fault does not fail | A decision by the author, 4 December 2026 | This repository | Yes |
| 34 | First run: a screen touched by name that cannot be captured does not stop when a shared file is touched too; inner files say pass | Review of the first-run command's safety | The `first-run` command | No |
| 35 | First run: an expect line with no screens is met on any one captured screen | Review of the first-run command | The `first-run` command | Not known |
| 36 | First run: a slow data request can be under way when the page is called quiet | Reviews of the first-run command and of its safety | The `first-run` command | The printed rule: yes |
| 37 | First run: a not-found page with different words at each address is compared as a screen | Review of the first-run command's safety | The `first-run` command | Not known |
| 38 | Outside hosts all refused: pages judged without their pictures and fonts | Later runs of 4 December 2026, with volatile names | This repository | No |
| 39 | Widths come from the change's own description | Review of the first-run command's safety | The `first-run` command | No |
| 40 | Screens were chosen knowing where each change shows; no held-out set | The runs of 4 December 2026 on eight changes | This repository | No |
| 41 | The browser guard trusts an environment variable | Later runs of 4 December 2026, with volatile names | This repository | The rule: yes |
| 42 | Rules with no test of their own (right edge, touch target for box, opacity, role change, others) | Stated since it was built | Changed: a review of the touch-target exemption for links inside sentences switched off the right-edge, touch-target, opacity and role-change rules one at a time, and each time a test in `test/` failed. The others on the list in `compare-verify.md` section 7 were not checked. | Those four: yes |
| 70 | An inline link with no role other than link is exempt from the touch-target size when the test in `src/inline-target.ts` counts three words in its container, also when the link stands on a line of its own there. The test does not prove that a person can see the words: text that is transparent, in the colour of its background, under another box, very small, cut off by the container's overflow, or moved off the page by a text indent on the container still counts. Words in a nested box whose display is not `inline` (an absolutely placed box, for one) do not count. A word that the markup splits over several text nodes counts once for each part | Stated when the exemption was built; two reviews of the exemption | This repository | No |

## A good change can fail

| # | The limit | Found by | Applies to | Does a test pin it? |
|---|---|---|---|---|
| 43 | An old finding counted as new after its element is renamed | Later runs of 4 December 2026, with volatile names | Corrected in this version (section 6c of `compare-verify.md`). | Yes |
| 44 | The wrap rule fires where no box moved, as an error | Later runs of 4 December 2026, with volatile names | Changed in this version: that rule is a warning (section 6d). | Yes |
| 45 | Touch-target rule has no exemption for a link inside a sentence | A run on shadcn-admin | Changed in this version: a link inside a sentence is exempt (`src/inline-target.ts`). | Yes |
| 46 | An expect text line compares the element's own text only | A run on shadcn-admin | This repository | Partly |
| 47 | A control removed on purpose fails `compare` without an expect file | The runs of 4 December 2026 on eight changes | This repository | Not known |
| 48 | A new checker error that is an intended consequence fails unless accepted | The runs of 4 December 2026 on eight changes | This repository | Not known |
| 49 | A blind line stating a direction the captures do not show fails a good change | The runs of 4 December 2026 on eight changes | This repository | Not known |
| 50 | An element changed two ways at once is sorted as a side effect | Later runs of 4 December 2026, with volatile names | This repository | Not known |
| 51 | A part-finding that can be placed on one side only is new | Review of the share count and finding matching | This repository | Yes |
| 52 | Part-findings: holder's edge moved, list under a fixed bar, another holder, unnamed row | Reviews of finding matching and of part-finding matching | This repository | Yes |
| 53 | Share over the smaller side flags too much (3 of 4 prints 75%) | Review of part-finding matching and the share | This repository | Yes |
| 54 | A named text that changes width between runs still makes a gap | Stated since it was built | This repository | Not known |
| 55 | Naming an element volatile turns consequences into side effects | Review of the volatile-name design | This repository | Not known |
| 56 | `--strict` fails every real run (38 to 97 side effects each) | Stated since it was built | This repository | Not known |
| 57 | Two ordinary changes at once read as "replaced screen" | Stated since it was built | This repository | Not known |
| 58 | Bold 18.66 px text held to 4.5:1 | Stated since it was built | This repository | Not known |
| 59 | A real page whose heading is only "404" is taken for not found | Stated since it was built | The `first-run` command | Not known |
| 60 | An animation that never ends makes every capture a gap | Stated since it was built | The `first-run` command | Not known |
| 61 | A dev server that restarts mid-run stops the command (Actual Budget) | A run on Actual Budget | The `first-run` command | The rule: yes |
| 62 | A shared changed file marks every screen touched; any that cannot open makes the run INCOMPLETE | A run on Actual Budget | The `first-run` command | Not known |
| 63 | Only `data-testid` is read; `map` found 0 screens on Superset | The Superset runs | This repository | Not known |
| 71 | A link inside a sentence is still held to the touch-target size when its computed display is not `inline` (a link that is a flex item, for one), when it has a role other than link, when a wrapper whose display is not `inline` stands between the link and the words (a link and its words together inside one such wrapper are not held), when the words sit inside a label or an element with a role or a tabindex that is itself inside the link's container, or when fewer than three runs of letters count (a sentence written without spaces can be one run; digits are not counted) | Stated when the exemption was built; two reviews of the exemption | This repository | Partly: the display, the role, digits, a tabindex or role on the words, and a block with one word |
| 72 | A covered element can get an error for the wrong reason. On an earlier version of test case ADM-038, at 320 and 390 px, a button of the fixed page lay fully under a panel (the capture counted 5 of its 5 sample points as covered). The error the tool raised there was low contrast on that button (`renderlint/contrast`): the right element, the wrong reason (at 390 px a label under the same panel got the same error). A wrapped checker's occlusion rule did report the cover, but it was not on the list of rules that fail a plain run, so it showed as a warning. No rule of the tool's own turns the capture's cover counts into a finding in a plain run; only a comparison of two runs reads them | Test set run, 8 December 2026 | This repository | No |

## Safety of the first run

These are not about verdicts. They are ways the `first-run` command can run or touch something it says it does not.

| # | The limit | Found by | Applies to | Does a test pin it? |
|---|---|---|---|---|
| 64 | Repository code runs before the stop that says none ran (yarn's `yarnPath` on a version probe) | Review of the first-run command's safety | The `first-run` command | No |
| 65 | A quoted `yarnPath` key, or a renamed pnpm hooks file, passes the install-code stop | Review of the first-run command's safety | The `first-run` command | No |
| 66 | A bystander process with a checkout file among its arguments is signalled | Review of the first-run command's safety | The `first-run` command | No |
| 67 | "Never through a shell" is marked tested and no test holds it | Review of the first-run command's safety | The `first-run` command | No |
| 68 | A marker file is written through a symlink the repository can commit | Review of the first-run command's safety | The `first-run` command | No |
| 69 | A repository that already holds `node_modules` skips the install-code look | Review of the first-run command's safety | The `first-run` command | Not known |

## The read-only page

A command that builds a read-only page from saved runs was written and is not included in this repository. The last independent review of it found eight statements on the built page or in its docs that are untrue for inputs the reviewer made: a replaced screen's "none of them fails the run"; a line that was not applied pointing at two different elements; an accepted error shown with the accept line of another width; "the expect file was not given" when another change's file was given; two error messages that show more than the docs say; four answers without the content-policy header; "nothing was written" with a folder left behind; one test title. No test pins any of them.
