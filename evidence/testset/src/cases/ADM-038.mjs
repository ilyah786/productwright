export default {
  title: 'A side sheet is mounted outside the element that defines --accent, so its "Publish" button has no fill and its near-black label sits on the dark sheet (about 1.1:1)',
  viewport: { width: 1400, height: 900 },
  state: 'An observing-night editor with the "Publish night" sheet built already open on the right.',
  axeRules: ['color-contrast'],
  axeRulesOnFixed: ['aria-allowed-role', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const btn = document.querySelector('[data-fault]');
    const c = contrastOf(btn);
    return { present: c.ratio < 4.5, value: { ratio: c.ratio, label: c.fg, behind: c.bg, ownFill: getComputedStyle(btn).backgroundColor } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Observing nights · Kestrel Hill Astronomers</title>
<style>
  :root { color-scheme: dark; --on-accent: #0e1624; }
  ⟦.app¦:root⟧ { --accent: #8fbaff; }
  html { background: #0f1217; color: #e3e7ee; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  .app { padding: 24px 40px; max-width: 820px; }
  h1 { font-size: 24px; margin: 0 0 8px; }
  label { display: block; margin: 16px 0 4px; }
  input, textarea { width: 100%; box-sizing: border-box; min-height: 44px; padding: 8px 10px; font: inherit; color: #e3e7ee; background: #181d25; border: 1px solid #455062; border-radius: 6px; }
  textarea { min-height: 96px; }
  .btn { min-height: 44px; padding: 0 18px; font: inherit; border-radius: 6px; border: 1px solid transparent; }
  .btn-primary { background: var(--accent); color: var(--on-accent); }
  .btn-quiet { background: transparent; color: #e3e7ee; border-color: #55617a; }
  .app .btn { margin-top: 20px; }
  .sheet { position: fixed; top: 0; right: 0; bottom: 0; width: 380px; padding: 24px; box-sizing: border-box; background: #1c2029; border-left: 1px solid #333b49; }
  .sheet h2 { font-size: 19px; margin: 0 0 8px; }
  .sheet .row { display: flex; gap: 12px; margin-top: 24px; }
  @media (max-width: 1199px) { .app { padding: 24px 16px; } .sheet { position: static; width: auto; padding: 24px 16px; border-left: 0; border-top: 1px solid #333b49; } }
</style>
</head>
<body>
<div class="app">
  <h1>Edit observing night</h1>
  <label for="title">Title</label>
  <input id="title" value="Jupiter at opposition">
  <label for="notes">Notes for members</label>
  <textarea id="notes">Bring red torches. The car park gate closes at 23:30.</textarea>
  <button class="btn btn-primary" type="button">Save draft</button>
</div>
<aside class="sheet" role="dialog" aria-labelledby="sheet-title">
  <h2 id="sheet-title">Publish night</h2>
  <p>Members on the mailing list will get an invitation for Friday 16 October, 20:00.</p>
  <div class="row">
    <button class="btn btn-primary" type="button" data-fault>Publish</button>
    <button class="btn btn-quiet" type="button">Not yet</button>
  </div>
</aside>
</body>
</html>`,
};
