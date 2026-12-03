# Several repositories, several clients

Status: the formats below exist and are tested on web. Capturing iOS and Android is designed here and not built.

## 1. What is built

A product is several repositories. Each repository is one **client** of the product: `web`, `admin`, `ios`, `android` or `desktop`.

| Piece | Where | What it does |
|---|---|---|
| Workspace file | `schemas/workspace.schema.json`, `samples/workspace.sample.json` | Lists the repositories, the client each one is, and the product's named elements. |
| Product element | `elements` in the workspace file | One name ("add-button") and, per client, how to find it there. |
| `client` field | capture (`capture/0.2`), finding (`findings/0.3`), diff (`diff/0.1`) | Every record says which client it is about. |
| Verdict per client | `verdict.byClient` in findings, `byClient` in verify | One pass or fail per client, and one for the product. |
| Expectation | `schemas/expect.schema.json` | Names a product element and a change. It applies to every client in the workspace unless it lists `clients`. |

Rules that hold today:

- **Clients are never compared with each other.** A client's head run is compared with the same client's base run. The product-level verdict is the "and" of the client verdicts.
- **A client that was not checked is not a pass.** If the workspace lists `ios` and there is no iOS capture, `verify` reports `ios: not checked`, adds a gap and fails. An expectation that names an element with no mapping for a client is reported the same way.
- **One element name, one matcher per client.** A web matcher uses role, accessible name, text, test id, id or tag. Another client's matcher uses the same field names; what they mean there is set out in section 3.

Not built: running a client other than web, reading a workspace in `run` or `diff` (they take one repository), and selecting screens across repositories from one change.

## 2. What a capture must hold on any client

Compare and verify read only these fields. A client's capture tool has to fill them and nothing else.

| Field | Meaning | Needed for |
|---|---|---|
| `client`, `screen.id`, `screen.state`, `conditions` | What was captured, under which size, text size and theme | Pairing base with head |
| `elements[]` in a stable order, with `depth` | The tree, flattened | Matching elements; ancestors |
| `tag` | The kind of element as the platform names it | Matching |
| `role`, `name` | Accessibility role and label | Matching; "name" and "role" measures |
| `text` | The element's own text | Matching; "text" measure |
| `box` | Frame in screen points, scroll included | "box" measure; moved groups |
| `style.color`, `style.backgroundColor`, `bg`, `contrast` | Colours and the contrast of text on what is behind it | "colour" and "contrast" measures |
| `seen` (cut, out, covered) | How much of the element can be seen | "visibility" measure |
| `sel` | A path that is unique inside this capture | Reporting; a test id or identifier at its end is treated as stable |

`got` (what the device actually gave) and `stability` are needed by the runner's gaps: wrong size, wrong text size, wrong theme, never finished drawing.

## 3. Capturing iOS (design)

Source of the tree: an XCUITest that launches the app on a simulator and reads `XCUIApplication().snapshot()`. One snapshot gives every element's type, identifier, label, value, frame, and enabled and selected states in a single call.

| Capture field | iOS source | Note |
|---|---|---|
| `tag` | `elementType` (button, staticText, cell, ...) | |
| `role` | `elementType` mapped to the web role names where one exists (button, link, textbox, image, heading via traits) | The mapping table is part of the capture tool, versioned with it. |
| `name` | `label` | |
| `text` | `label` for static text; `value` for fields | |
| `sel` | path of types with `identifier` at the end when set | `accessibilityIdentifier` is the stable id. |
| `box` | `frame` | Points, not pixels. |
| `seen.out`, `seen.cut` | frame against the frames of scroll-view and clipping ancestors | Same five-point rule. |
| `seen.covered` | not in the snapshot | Needs a hit test per element (`hitPoint`, or `isHittable`), which costs a round trip each. First version: interactive elements only. |
| colours, `bg`, `contrast` | not in the snapshot | See below. |

Colour is the hard part. The accessibility tree has no colours. Two options:

1. **A debug-only hook in the app** that walks the view tree and writes each view's text colour and resolved background next to its accessibility identifier. Exact, and it means a small library inside the app under test. SwiftUI hides much of the view tree, so this works well for UIKit and poorly for SwiftUI.
2. **Sample the screenshot.** Take one screenshot; for each text element estimate the text colour and the background from the pixels inside its frame (the two dominant clusters). No code in the app, works for SwiftUI, and is approximate: gradients, images and thin fonts give noisy values. Contrast from sampled colours should be reported with a tolerance, and a change smaller than the tolerance should not count as a difference.

Recommendation: option 2 first, marked as estimated in the capture (`contrast` with a separate `estimated: true` flag), because it needs nothing from the app.

Conditions: device type gives the width, Dynamic Type size gives the text size (`-UIPreferredContentSizeCategoryName` launch argument), and `simctl ui appearance` gives the theme. Reaching a screen needs a route per screen: a deep link where the app has one, else a short scripted walk kept in the repository's screen map.

Repeatable rendering: fixed clock and seeded data cannot be injected from outside as on the web. The app needs launch arguments it honours in debug builds (a fixed date, a seed, a stub server address). Without them a capture is marked not repeatable, which is a gap.

Cost to expect: a simulator boot and app launch per condition set (tens of seconds), a snapshot per screen (about a second), and one hit test per interactive element.

## 4. Capturing Android (design)

Source of the tree: an instrumented test (UI Automator, or Compose's test rule for Compose screens) on an emulator.

| Capture field | Android source | Note |
|---|---|---|
| `tag` | `className` of the node | |
| `role` | Compose `SemanticsProperties.Role`, else class name mapped to web role names | |
| `name` | `contentDescription`, else text | |
| `text` | `text` | |
| `sel` | path of class names with the resource id or Compose test tag at the end | `resource-id` and `testTag` are the stable ids. |
| `box` | `boundsInScreen` | Pixels; divide by density to get dp so that two densities compare. |
| `seen.out`, `seen.cut` | bounds against scrollable and clipping ancestors; `isVisibleToUser` | |
| `seen.covered` | not in the tree | Views: walk the window's view tree in z-order. Compose: not available; first version leaves it out and says so. |
| colours | Views: `TextView.getCurrentTextColor()` and the background drawable, read in an instrumented test. Compose: not exposed | Same two options as iOS; screenshot sampling first. |

Conditions: emulator profile for width, `font_scale` setting for text size, night mode for theme. Routes: deep links, else a scripted walk. Repeatable rendering: the same need for debug-build switches as on iOS.

## 5. What stays the same on every client

- The diff, the five verdicts, moved groups, and the sorting in `verify` read only the fields of section 2. They need no change.
- Findings from platform checkers (for example the platform's accessibility audit) plug in as checkers and are compared the same way: on the element they are about.
- A measure a client cannot capture is left out of its captures. The diff then says nothing about that measure on that client. That has to be visible: the capture tool should list the measures it does not fill, and `verify` should refuse an expectation about such a measure on that client as "not checked". This is not built.

## 6. Open points

- The role mapping between platforms is a judgement table. It needs a test set of its own.
- Estimated colours need a measured tolerance before any contrast verdict on mobile can fail a run.
- One change that touches two repositories needs one expect file and two pairs of runs. The verify command takes one pair today.
- Element order must be stable between two captures of the same build. On the web it is document order. On iOS and Android the snapshot order is stable in practice for one OS version; that should be measured, not assumed.
