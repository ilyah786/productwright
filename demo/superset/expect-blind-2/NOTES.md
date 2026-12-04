# Notes: expect files for 46830, 46222, 46235 (written blind)

Sources used: the brief, `expect.schema.json`, each change's `description.txt` and `change.diff`, and the output of `./check.sh`. Nothing else was opened (not `BRIEF-actual.md`, not the other change folders, not `check.sh` itself).

Check runs: 10 in total (46830: 4, 46222: 3, 46235: 3). The last run of each was on the final file.

Check shows no class names in the CSS paths of this app (only tags, ids and nth-of-type), so no line uses a class name. `selectorContains: "ant-menu-horizontal"` and `"nav-right"` both matched nothing.

## 46830 (navbar grows when wrapped)

From the description and diff: one CSS value, `height: 100%` to `height: auto`, on the main nav list. Below about 820px the wrapped navbar no longer overlaps the page; it grows and pushes the page down. On Saved Queries the "SQL" page title was hidden and "Bulk select" was cut off. At 1200 nothing should change, so there is no line for 1200.

Final lines (all `ok`):
- `navbar-grows`: `#main-menu`, size larger, width 790.
- `page-pushed-down`: `main`, place down, width 790.
- `bulk-select-uncovered`: button "Bulk select", visibility better, width 790 (no screens named, so it needs to show on one screen).
- `sql-title-uncovered`: the "SQL" page title on savedqueries, visibility better, width 790.

What check changed: my first matchers (`selectorContains: ant-menu-horizontal`, `tag: header`) named nothing; check's examples showed the navbar is `#main-menu` and the page is `main[main]`. `text: "SQL"` alone also named the navbar's SQL tab, so I added the path of the page title.

Guesses:
- That the tool measures "covered by the navbar" as visibility. The description says the title is hidden and the button is cut off; I cannot see how the capture records it.
- That `#main-menu` itself grows (and not only an inner wrapper). I did not name the inner `ul[menu]`: I cannot tell from the diff whether its own box changes size or only its parents' do. If it does, it will be listed as a side effect.
- `bulk-select-uncovered` is named for the Bulk select button on any screen; the description only confirms it for Saved Queries.

## 46222 (gap between Bulk select and New)

From the description and diff: `SubMenu` renders a `component` entry in a Fragment instead of a `<span>`, so the New dropdown button is again a direct sibling of Bulk select and the Button spacing rule gives an 8px gap, at 1280 and in the collapsed header at 700. Databases is meant to look the same, so it has no line.

Final line (`ok`):
- `actions-group-wider`: the `div` that holds the header buttons (third child of the page navigation row), size larger, screens datasets, widths 700 and 1280.

What check changed: I first drafted a `goes` line for the wrapper `<span>`. The matcher cannot anchor the end of a path, so it also named the spans inside the New button on both screens (20 elements); I dropped it. The format has no way to state a gap between two elements, and which button moves depends on how the group is aligned, which neither the diff nor check shows. The size of the group does not depend on that, so I stated that.

Guesses:
- That the buttons' group is sized by its content at both widths, so the new 8px makes it wider. If it is a fixed or full-width box at 700, the line will not be met there.
- Not stated, and expected as free moves: Bulk select and the button before it move left where the group is right-aligned, or New moves right where it is left-aligned. From memory of this app's styles (not from the diff or check) the wide header is right-aligned and the collapsed one left-aligned; I did not build a line on that.
- The removed wrapper span, on both Datasets and Databases, is not named and may be listed as a side effect.

## 46235 (Thumbnails switch)

From the description and diff: the switch gets `aria-label="Thumbnails"`, and it moves from the `name` of a link-style Button to the `component` field, which SubMenu renders with no Button around it.

Final lines (both `ok`):
- `switch-named`: role switch, name added, to "Thumbnails". Before the change check shows `button[switch]` with no name.
- `wrapping-button-goes`: button named "Thumbnails" goes. Before the change check shows it as the parent of the switch. After the change the switch has role `switch`, so I expect it not to be matched by `role: button`.

What check changed: nothing in these two matchers; the first run confirmed both. `selectorContains: nav-right` named nothing.

Guesses:
- If the tool treats the switch (a `<button role="switch">`) as role `button` named "Thumbnails" after the change, the `goes` line would not be met.
- Not stated: the "Thumbnails" label is no longer link-styled, so its colour may change (the description says only that it becomes plain text). The diff does not give the colours, so I did not guess a direction. The switch and label may also shift a few pixels as the button's padding goes.

## Throwaway lines (used only to look at the screens, none kept)

46830:
- `look-menu` selectorContains "ant-menu-horizontal" (nothing); `look-bulk` button nameContains "Bulk select"; `look-header` tag header (nothing); `look-sql` text "SQL".
- `look-menu` role menu; `look-menubar` role menubar (nothing); `look-ul` tag ul; `look-nav` tag nav; `look-navigation` role navigation; `look-banner` role banner (nothing); `look-main` tag main; `look-menuitem` role menuitem; `look-subnav` pattern within the page navigation.

46222:
- `look-new` button nameContains "New"; `look-bulk` button nameContains "Bulk select"; `look-navright` selectorContains "nav-right" (nothing).
- `wrapper-span-goes` tag span under the buttons' group (too wide, dropped).

46235:
- `look-switch` role switch; `look-button` button nameContains "Thumbnails"; `look-text` text "Thumbnails"; `look-navright` selectorContains "nav-right" (nothing).
