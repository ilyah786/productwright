# Notes on the three expect files

Nothing in any matcher comes from memory of the app's code. Every matcher is built from the diff, the description, or the paths and roles that check printed.

Check runs: 46830 three times, 46222 three times, 46235 twice.

## 46830 (main navbar grows when wrapped)

From the description and diff: one CSS value on the horizontal main menu goes from `height: 100%` to `height: auto`. Below about 820px the wrapped tab list (about 114px) no longer overflows its 38px row; the navbar grows and pushes the page down. On Saved Queries the "SQL" title was hidden and "Bulk select" cut off. At 1200px nothing changes, so every line is limited to width 790.

What check changed:
- Run 1: `role: menubar`, `selectorContains: ant-menu-horizontal` and `tag: header` all matched nothing. Class names are not in the paths, and the list has role `menu`.
- Run 2: found the list as `#main-menu > div > div:nth-of-type(1) > ul` and the bar as `#main-menu`.
- Run 3: final, all four lines `ok`.

Final lines:
- `main-nav-list-grows`: the `ul`, size, at 790. Follows directly from the diff.
- `navbar-grows-with-list`: pattern within `#main-menu`, box, at 790 (53 elements a screen, 19% at most). The containers around the list grow with it. Guess: which of the containers change size is not visible before the change.
- `sql-title-uncovered`, `bulk-select-uncovered`: visibility better, savedqueries at 790. Taken from the description. Guess: I cannot see whether the tool measures "covered by the navbar" as a visibility change.

Probe lines, tried and removed:
- `probe-header` (`tag: header`, size): matched nothing.
- `probe-mainmenu` (`id: main-menu`, size): replaced by the pattern line.
- `probe-mainmenu-divs` (`tag: div`, `selectorContains: #main-menu > div`, size): 10 elements a screen, used to see the structure.
- `probe-sql` without the `main > div` part: also matched the "SQL" menu item in the navbar, so the final line adds the path piece.

## 46222 (gap between Bulk select and New on Datasets)

From the description and diff: SubMenu renders a `component` entry in a Fragment, no longer in a `<span>`, so the New dropdown button is again a direct sibling of Bulk select and gets the usual 8px left margin. The gap goes from 0 to 8px at 1280 and in the collapsed header at 700. Databases is meant to look the same. A dead margin on the Dropdown is removed, with no visible effect.

What check changed:
- Run 1: `selectorContains: nav-right` matched nothing (no class names in the paths). The New button is `nav > div > div:nth-of-type(3) > span > button`, named "plus New down".
- Run 2: a `goes` element line on the wrapper span also named the four spans inside the button, since the matcher has no way to end a path. Changed to a pattern.
- Run 3: final, both lines `ok`.

Final lines:
- `header-buttons-respaced`: pattern within the header's button container, box, on datasets (18 elements a screen). Guess: I cannot tell from the capture before whether New moves right or Bulk select and the container shift or widen, so the line names the button region and not one button.
- `wrapper-span-goes`: pattern within the span, goes, all screens (the Databases New button has the same span). Guess, and weak: the matcher still names 5 elements a capture (the wrapper and the spans inside the button). Only the wrapper is meant. Whether the tool reports the inner spans as gone when their path loses the span, I cannot see.

Probe lines, tried and removed:
- `new-button-moves` (`role: button`, `nameContains: New`, place): replaced by the region pattern.
- `probe-bulk` (`role: button`, `nameContains: Bulk select`, place).
- `probe-span` (`tag: span`, `selectorContains: nav-right`, goes): matched nothing.

## 46235 (Thumbnails switch on Home)

From the description and diff: the switch gets `aria-label` "Thumbnails" and moves from the button entry's `name` to `component`, so SubMenu no longer wraps it in a Button. The visible label is meant to stay as it was.

What check changed: nothing in the matchers. Run 1 showed the switch as `button[switch]` with no name inside `[button] "Thumbnails"`, which is what the description says. Run 2 only tightened the button line with an exact name and its path.

Final lines:
- `switch-named`: `role: switch`, name becomes "Thumbnails".
- `wrapping-button-goes`: the outer "Thumbnails" button goes.

Not named, on purpose: the "Thumbnails" label text. It was inside a link-style button and is now plain text, so its colour or position may change. The description says the visible label stays as it was, so I did not claim a colour change as intended. If one shows, it is a side effect the description does not ask for.

Probe line, tried and removed:
- `probe-text` (`text: Thumbnails`, colour): found the label span inside the button.
