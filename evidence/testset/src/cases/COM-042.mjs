export default {
  title: 'A sixth 64 px button in a fixed bottom toolbar makes the row 440 px wide on a 360 px phone, so "Save" sits past the right edge where nothing can scroll to it',
  viewport: { width: 360, height: 800 },
  state: 'A field-notes editor with one note open and the toolbar fixed to the bottom of the screen.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]', '[data-fault] button:last-child'],
  probe: async () => {
    const bar = document.querySelector('[data-fault]');
    const last = bar.querySelector('button:last-child');
    const u = unreachable(last);
    // Buttons of a set width push the row past the edge; buttons that share the row cannot, and then the limit is
    // the widest label against the inside of its button.
    const buttons = [...bar.querySelectorAll('button')];
    const beyond = Math.round(getComputedStyle(last).flexShrink === '0' ? last.getBoundingClientRect().right - innerWidth : Math.max(...buttons.map((b) => widestWord(b) - contentBox(b).width)));
    return { present: u.length > 0, value: { beyondLimitPx: beyond, lastButton: last.textContent.trim(), box: box(last), viewportWidth: innerWidth, unreachableSides: u } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Note · Hedgerow Survey field notes</title>
<style>
  :root { color-scheme: dark; }
  html { background: #131614; color: #e6ebe7; font: 16px/1.55 system-ui, sans-serif; }
  body { margin: 0; padding: 16px 16px ⟦96px¦152px⟧; }
  h1 { font-size: 22px; margin: 0 0 8px; }
  .meta { color: #b9c4bc; margin: 0 0 12px; }
  .toolbar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; gap: ⟦8px¦4px⟧; padding: 8px; ⟦¦flex-wrap: wrap;⟧ background: #1d221f; border-top: 1px solid #36403a; }
  .toolbar button { ⟦flex: none; width: 64px;¦flex: 1 1 30%; min-width: 44px;⟧ min-height: 52px; padding: 0; font: inherit; font-size: 13px; color: #e6ebe7; background: #28302b; border: 1px solid #45514a; border-radius: 6px; }
</style>
</head>
<body>
<h1>Lane end, north hedge</h1>
<p class="meta">Tuesday 12 May, 07:40</p>
<p>Thirty-metre stretch, mostly hawthorn with some field maple and two young ash. Blackthorn suckers spreading into the margin on the east side.</p>
<p>Yellowhammer singing from the top of the old oak. Bank vole runs along the base of the hedge.</p>
<div class="toolbar" role="toolbar" aria-label="Note tools" data-fault>
  <button type="button">Bold</button>
  <button type="button">Italic</button>
  <button type="button">List</button>
  <button type="button">Photo</button>
  <button type="button">Voice</button>
  <button type="button">Save</button>
</div>
</body>
</html>`,
};
