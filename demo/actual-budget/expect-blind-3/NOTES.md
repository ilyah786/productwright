# Notes: five expect files for Actual Budget (blind)

Sources used: the brief, `expect.schema.json`, each change's `description.txt` and `change.diff`, and the output of `./check.sh`. Nothing else was opened. A first `ls` of the folder listed the file names in `out/` (other change numbers); none of those files was opened.

Check runs: 12 in total (9497: 2, 9511: 3, 9673: 3, 8802: 2, 9002: 2). Check never printed colour values, so every colour value in the files comes from the description or the diff, confirmed only by a `from` pattern naming elements.

## 9497 (manage pages, search box no longer covers the add button)

- From the description: release note says the search box covered the add button on tags, rules and schedules at narrow widths.
- From the diff: `ManagePage` lets the search wrapper shrink (`flex: 100 1 100px`, `maxWidth: 250`), the actions group no longer shrinks, the row may wrap; all four pages pass `width="100%"` to Search.
- Lines:
  - `add-button-uncovered`: button named "Add new…" visibility better, screens rules, schedules, tags (strict, as the release note names these three). Payees has no "Add new" button in the capture.
  - `search-box-shrinks`: textbox "Filter …" size smaller, no screen or width named (needs to show once).
- Check changed: the probe showed the textbox names ("Filter payees…" etc.) and that `nameContains: "Add"` also catches the sidebar "Add account"; narrowed to "Add new".
- Guesses: at which of 520/600/700 the overlap exists is unknown to me, so no widths are named. If on one of the three screens the button was not covered at any captured width, the strict `screens` makes the first line fail. "Visibility better" assumes the tool measures the covering by the search box.
- Throwaway lines: p1 (`tag: input`, size), p2 (button nameContains "Add"), p3 (button nameContains "new").

## 9511 (zero and neutral amounts contrast)

- From the description: light theme navy100 `#e8ecf0` to navy500 `#627d98`, contrast 1.19 to 4.28.
- From the diff: `tableTextSubdued` and `numberNeutral` change; `budgetNumberZero` refers to `tableTextSubdued`.
- Lines:
  - `subdued-colour-navy100-to-navy500`: colour pattern `rgb(232, 236, 240)` to `rgb(98, 125, 152)`.
  - `zero-amount-contrast`: elements with text "0.00", contrast larger. "larger" and not "better" because 4.28 is still under 4.5.
- Check changed: a contrast pattern with colour values named nothing (expectation-error), replaced by the element line. The colour pattern also names elements that carry navy100 for other reasons (Help button, month labels, icons; 11% of the 390 screen); they count only if they go to navy500.
- Guesses: not every "0.00" is a subdued zero (some are summary figures); the line needs to show once.
- Throwaway lines: p1 (text "0.00" colour darker), p2 (textContains "0.00" contrast), p2 (text "0.00" colour from/to), p3 (contrast pattern with colour values).

## 9673 (raise colours that miss the contrast targets)

- From the description and diff, light theme only: `errorText` red500 to red600 (`#cf1124` from DESIGN.md; red500 `#e12d39` is DESIGN.md's Negative Red), `warningText` orange700 to orange800 (`#87540d`; orange700 `#b88115` is DESIGN.md's Warning Gold, confirmed by check naming the "Due" status), `mobileNavItem` gray300 to gray500, `noticeText`, `noticeTextLight`, `tableTextLight`.
- Lines:
  - `error-text-red500-to-red600` and `warning-text-orange700-to-orange800`: colour patterns.
  - `missed-status-contrast` (larger) and `due-status-contrast` (better): the status texts on the account's scheduled rows.
  - `mobile-nav-items-darker` (pattern within the mobile nav links, colour darker, width 390) and `mobile-nav-items-contrast` (the links, contrast better, width 390).
- Check changed: `tag: nav` matched nothing, so the mobile nav links are matched by role link plus the path piece `> a:nth-of-type(` (taken from check output). The red pattern also names negative amounts and the mobile "Delete" buttons, which carry red500 from other tokens and should not change.
- Guesses:
  - "Missed" and "Due" on the schedules screen are not red500/orange700 (the patterns name nothing there), so the contrast lines are expected to be met on the accounts screen only.
  - "Missed" contrast "larger", "Due" contrast "better": computed from the hex values by estimate, not printed by check.
  - Mobile nav: I do not know the gray300/gray500 values nor whether the colour sits on the link, the svg or both; the selected tab uses another token and will not change.
  - Not named because I could not locate them: `noticeText`, `noticeTextLight`, `tableTextLight`. A hex for navy400 from memory (`rgb(130, 154, 177)`) named nothing and was dropped; no matcher from memory remains in the file.
- Throwaway lines: p-red500, p-green700 (from only), p-gold, p-navy400, p-nav (`tag: nav`), p-link (role link), p-navin, p-navfrom (bogus from/to to see whether values print; they do not), p-up ("Upcoming"), p-paid ("Paid"), p-sched ("Scheduled"), p-due, p-missed.

## 8802 (Notifications panel)

- From the description: a Notifications panel, on by default, can be turned off in Settings.
- From the diff: `NotificationsButton` is added to the titlebar after the privacy button; `aria-label` "Notifications" or "Notifications: N unread"; `data-testid="notifications-button"`. On first run the last-seen date is recorded, so no unread badge and no "What's new" message are expected.
- Line: `notifications-bell-appears`: button with name containing "Notifications" appears, on accounts, budget and payees at 700 and 1440 (strict).
- Check changed: nothing in the line; a probe confirmed the titlebar (Help, privacy button) is present at 700 as well as 1440, and that nothing named "Notifications" exists before.
- Guesses: the whole line is `resolved-after`. Buttons left of the bell should move left (a move, free). The svg inside the button and its wrapper are not named. If the feed cannot load the button still renders (it depends only on the setting).
- Throwaway lines: p-help (button "Help"), p-notif (textContains "otification"), p-priv (button nameContains "rivacy").

## 9002 (standard sizes on Button, Text, Input)

- From the description: maintenance; size presets, omitted prop renders as before.
- From the diff: migrations mostly keep values. On the captured screens the one intended visible change I found is `mobile/schedules/SchedulesListItem.tsx`: schedule name from `fontSize: 15` to `size="large"`, which is 16px / 22px line-height under 512px. Nothing on the 1440 screens.
- Line: `mobile-schedule-name-larger`: the name span of each schedule row, size larger, schedules at 390.
- Check changed: `testId: "name"` (mobile account group header in the diff) names nothing on the captured accounts screen, dropped. The name span is matched by the path piece ` > div > div:nth-of-type(1) > span` from check output; it names exactly the four schedule names.
- Guesses: "larger" is the area of the span's box. If the span is stretched to the row width and the old line-height was above 22px, the box could come out the same or smaller; I could not see boxes. Rows growing taller is not named.
- Throwaway lines: p-span (span under `#react-aria`), p-name (`testId: name`), p-btn (role button on schedules 390).
