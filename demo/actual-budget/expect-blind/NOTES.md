# Notes on the five blind expect files

Written only from BRIEF.md, expect.schema.json and each change's description.txt and change.diff. Nothing was run. `accept` is left out everywhere.

## 9497
Taken from the release note and ManagePage.tsx: the search is wrapped in a shrinking box (basis 100px, max 250px), the action buttons no longer shrink, and the row may wrap. So the search box changes size or drops to its own line (`box`), and the add button stops being covered (`visibility` better). Guesses: that the search input's name is its placeholder ("Filter payees…" and so on, hence `nameContains: "Filter"`); that the add buttons' names contain "new" ("Add new", "Create new rule", "Add new schedule"), which the diff does not show; that the covering really happens at one of 520/600/700; and that `visibility` is how the tool records "no longer covered". The new wrapper box around the search and the actions container also change size and I had no matcher for them. No screens or widths named, since I could not tell at which ones the row runs out of room.

## 9511
`tableTextSubdued` and `numberNeutral` go from navy100 (#e8ecf0) to navy500 (#627d98) on light; both hex values are in the description. One colour pattern by value, and one contrast expectation inside the budget table. Guesses: the test id `budget-table` (not in the diff); `atLeast` 4 instead of the stated 4.28 because group rows may sit on a slightly tinted background; that `colour` means text colour.

## 9673
Light theme only was captured, so I named only the light changes: mobileNavItem, tableTextLight, noticeText, noticeTextLight, warningText, errorText. The palette file is not in the diff, so I only had hex values for some ends: red500 #e12d39 and green700 #147d64 (DESIGN.md wording plus the 9511 diff), red600 #cf1124 and orange800 #87540d (DESIGN.md line in this diff), navy500 #627d98 (9511 description). Where only one end was known the pattern has only `from` or only `to`. Mobile nav greys were unknown at both ends, so that one is a region: `within role navigation` at width 390. Guesses: that the mobile tab bar has role `navigation`; that each of these tokens is actually on one of the three screens (error, warning and notice text may not be); that a one-ended pattern is accepted.

## 9002
A maintenance change that says omitting `size` renders as before. The migrated texts on the captured screens are mobile-only: the schedule name in the mobile schedules list goes from 15px to the `large` preset, which is 16px / 22px line height below 512px. So one expectation: sizes change inside the list on schedules at 390. Guesses: that the mobile schedules list is a grid (`role: grid`), which the diff does not show. Nothing expected at 1440. Not expected, and likely to show as a small side effect: the mobile accounts group header name (`data-testid="name"`) now gets a 24px line height from the `extra-large` preset, which may shift row heights by a pixel or two.

## 8802
The title bar gains `NotificationsButton` (`data-testid="notifications-button"`, name "Notifications"), on by default, so it should appear on every desktop-layout screen; 700 and 1440 are both above the 512px mobile breakpoint, so I named all three screens and both widths. A second pattern names what is inside the button (the bell icon). The unread badge and the "What's new" toast are not expected: on a first run the feed only records a baseline. Guesses: that the title bar is rendered at 700; that neighbours in the title bar only move; the wrapper box around the button has no matcher.
