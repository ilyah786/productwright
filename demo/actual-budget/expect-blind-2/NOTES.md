# Notes on the five expect files

Check was run 13 times in all (9497: 3, 9511: 3, 9673: 3, 9002: 3, 8802: 1). Several of those runs used throwaway probe lines to learn roles, names and which colour values exist before the change; the files left in `out/` are the final ones and each was checked in its final form.

## 9497 — manage-page filter box

- From the description: the release note names tags, rules and schedules ("stop the search box from covering the add button at narrow widths").
- From the diff: the search is wrapped in a view with `flex: 100 1 100px; maxWidth: 250`, the search gets `width="100%"`, the actions view no longer shrinks, and the row may wrap.
- Check showed the filter inputs are `[textbox] "Filter rules…"` etc. and the add buttons are `[button] "Add new rule" / "Add new schedule" / "Add new tag"`. The payees screen has no "Add new" button.
- Changed after check: dropped a line for the payees filter (the release note does not claim payees, and there is no add button there to uncover); replaced a `box` line on the add button with `visibility` / `better`, which is what the release note says.
- Guesses:
  - `add-button-uncovered`: I do not know whether the tool's `visibility` measure sees one element covering another. If it does not, this line will be unmet.
  - The filter lines name the `<input>` only. The unnamed `div` around it (icon + input) will also change size, and the diff inserts a new wrapper `div`; I could not name either safely (only a loose CSS path matches), so they may be listed as side effects.
  - No widths given: I do not know at which of 520/600/700 the box actually shrinks.
  - The payees filter may also change size at these widths (the diff touches it); not claimed.

## 9511 — zero and neutral amounts

- From the description: light theme navy100 `#e8ecf0` (1.19:1) to navy500 `#627d98` (4.28:1).
- From the diff: `tableTextSubdued` and `numberNeutral` change; no layout change.
- Check showed `from: rgb(232, 236, 240)` names 73 elements, many of them not amounts (the same value is used as a background on page containers). The line keeps `to`, so it only asks for the ones that go to navy500. A contrast pattern `from: 1.19` names 8 zero amounts on the 1440 budget capture and none at 390.
- Changed after check: the contrast line first had a colour in `from` (expectation-error); it now uses the ratio 1.19. `atLeast` is 4.2, just under the 4.28 the description states.
- Guesses: none from memory. Open point: at 390 no element has contrast 1.19, so the contrast line can only be met at 1440; the colour line covers 390 if zero amounts there use the same token.

## 9673 — light-theme contrast colours

- From the description: error, warning and notice text, subdued text, table headers, mobile nav and hover states change; scheduled transactions unchanged in light.
- From the diff, light theme only: `mobileNavItem` gray300 to gray500, `errorText` red500 to red600, `warningText` orange700 to orange800, `noticeText` green700 to green800, `noticeTextLight` green500 to green700, `tableTextLight` navy400 to navy500.
- Colour values, and where they came from:
  - gray300 `#98a1ae` and gray500 `#4d5768`: stated in the 9511 description in this folder.
  - red600 `#cf1124` and orange800 `#87540d`: stated in this diff's DESIGN.md line.
  - red500 `rgb(225, 45, 57)` and orange700 `rgb(184, 129, 21)`: from the hex values quoted in the DESIGN.md context lines ("Negative Red", "Warning Gold"); that these are the red500 and orange700 steps is my inference. Check confirms both values exist before the change.
- What check showed: gray300 names the unselected mobile nav links and their icons on all three 390 captures. red500 names "Missed" and its icon (accounts 1440), "Delete" buttons (schedules 390), and negative amounts. orange700 names "Due" and its icon (accounts 1440).
- Changed after check: my first mobile-nav value came from memory and matched nothing; replaced with the value from the 9511 description. Dropped lines for `tableTextLight` (my navy400 value is from memory and matched nothing) and for notice text (green700 names only amounts and a balance; green500 names only account status dots, which the diff does not show to be notice text; the green800 value would have been from memory).
- Guesses:
  - `error-text-colour` and `warning-text-colour`: I cannot tell from the diff whether "Missed", "Delete" and "Due" use `errorText` / `warningText` or another token with the same value. Negative amounts use `numberNegative`, which does not change; the `to` value keeps them out.
  - `mobile-nav-item-contrast` names the "Transaction" link as one representative (it is unselected on all three screens).
  - Not claimed and possibly listed as side effects: the green account status dots, anything using `tableTextLight`, `noticeText` or `noticeTextLight`.

## 9002 — standard size presets

- From the description: a maintenance change; standard `size` presets on Button, Text and Input; omitting the prop renders as before.
- From the diff, for the captured screens (schedules, accounts at 390 and 1440): the mobile schedule list name goes from `fontSize: 15` to `size="large"` (16px / 22px below 512px); the mobile account group header goes from `styles.text` + `fontSize: 17` to `size="extra-large"` (17px / 24px below 512px). I found nothing in the diff that changes these two screens at 1440.
- Check showed the schedule names are spans at `… > div > div:nth-of-type(1) > span` inside each row button, and the headers are spans with the text "All accounts", "On budget", "Off budget". `testId: "name"` (from the diff) matches nothing in the capture.
- Changed after check: replaced the test id with text matchers; narrowed the schedule-name matcher to the four name spans.
- Guesses:
  - The three account-header lines: the font size stays 17px, so they change only if the old line height was not 24px. What `styles.text` set is not in the diff; my belief that it was smaller is from memory.
  - `mobile-schedule-name` uses a CSS path piece; if the path differs after the change the line would not resolve there.
  - Rows or buttons around these texts may change height by a pixel or two and be listed as side effects; not claimed.

## 8802 — Notifications panel

- From the description: a Notifications panel with release highlights and announcements, a bell in the title bar, on by default, can be turned off in Settings.
- From the diff: `NotificationsButton` is added to the Titlebar, a bare button with `aria-label` "Notifications" or "Notifications: N unread" and `data-testid="notifications-button"`; a `/notifications` route; a Settings checkbox and link (Settings is not a captured screen).
- Check: `resolved-after`, names nothing before the change, as an `appears` line should.
- Guesses:
  - The whole line is unverifiable before the change. Role and accessible name are from the diff, not from memory.
  - `screens` lists all three, on the assumption that the title bar shows on each at 700 and 1440.
  - Not claimed: the unread-count badge (on a fresh profile the code records the newest date and shows no count, but a count may show briefly), and the sticky "What's new" notification (only shown for a newly installed release). Neighbouring title-bar buttons move, which is a free consequence.

## Reads outside the folder

None. One early command piped `check.sh` (a file in this folder) to `/dev/null`; none of its text was shown to me, so I do not know its target paths. I opened nothing outside this folder.
