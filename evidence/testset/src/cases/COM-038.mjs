export default {
  title: 'A leftover ?view=share in the address makes the layout open its panel backdrop although there is no "share" panel, so a near-black full-screen backdrop covers the whole page',
  viewport: { width: 430, height: 932 },
  state: 'A neighbourhood events page opened at an address that still carries ?view=share from an earlier visit (the page puts it there on load to stand for that leftover).',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const pts = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].map(([x, y]) => document.elementFromPoint(innerWidth * x, innerHeight * y));
    const top = pts[0];
    const r = top.getBoundingClientRect();
    const covers = pts.every((p) => p === top) && r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95;
    const empty = !top.innerText.trim();
    return { present: covers && empty, value: { topElement: describe(top), coversViewport: covers, hasText: !empty, address: location.search } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>What's on · Elm Street Neighbours</title>
<style>
  :root { color-scheme: dark; }
  html { background: #121417; color: #e6e9ee; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
  h1 { font-size: 23px; margin: 0; }
  button { min-height: 44px; padding: 0 14px; font: inherit; color: #e6e9ee; background: #252a31; border: 1px solid #47505c; border-radius: 6px; }
  .event { padding: 12px 14px; margin-bottom: 10px; background: #1b1f24; border-radius: 8px; }
  .event b { display: block; }
  .backdrop { display: none; position: fixed; inset: 0; background: rgba(6, 8, 10, .97); }
  .panel-open .backdrop { display: block; }
  .panel { position: fixed; left: 0; right: 0; bottom: 0; padding: 16px; background: #1f242b; border-radius: 14px 14px 0 0; }
</style>
</head>
<body>
<header><h1>What's on</h1><button type="button" id="open-filters">Filters</button></header>
<div class="event"><b>Street clean-up</b>Saturday 10:00, meet by the post box</div>
<div class="event"><b>Seed and plant swap</b>Sunday 14:00, community hall</div>
<div class="event"><b>Bike repair afternoon</b>Wednesday 16:00, number 42's garage</div>
<div class="backdrop" data-fault></div>
<div class="panel" id="filters-panel" hidden>
  <p>Show events for: this week, this month.</p>
  <button type="button">Close</button>
</div>
<script>
  // Stands for the leftover value from an earlier visit.
  if (!location.search) history.replaceState(null, '', location.pathname + '?view=share');
  const view = new URLSearchParams(location.search).get('view');
  const panels = { filters: document.getElementById('filters-panel') };
  ⟦if (view) document.body.classList.add('panel-open');¦if (view && panels[view]) { document.body.classList.add('panel-open'); panels[view].hidden = false; }⟧
</script>
</body>
</html>`,
};
