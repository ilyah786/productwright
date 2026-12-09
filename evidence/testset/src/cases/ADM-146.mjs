export default {
  title: 'A search field sized to calc(100vw - 24px) with content-box sizing adds its padding and border, so it ends about 10 px past the right edge of a 360 px screen',
  viewport: { width: 360, height: 760 },
  state: 'A bird-sightings log at the top, with the filter row wrapped onto two lines.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const f = document.querySelector('[data-fault]').getBoundingClientRect();
    const past = Math.round(f.right - innerWidth);
    return { present: past > 0, value: { fieldRight: Math.round(f.right), viewportWidth: innerWidth, pastEdgePx: past, pageScrollWidth: document.scrollingElement.scrollWidth } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sightings · Marsh End Bird Group</title>
<style>
  :root { color-scheme: dark; }
  html { background: #121614; color: #e6ede8; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 12px; }
  h1 { font-size: 21px; margin: 4px 0 10px; }
  .filters { display: flex; flex-wrap: wrap; gap: 8px; }
  .filters button { min-height: 44px; padding: 0 12px; font: inherit; color: #e6ede8; background: #212824; border: 1px solid #44504a; border-radius: 6px; }
  .filters input { flex: none; width: calc(100vw - 24px); box-sizing: ⟦content-box¦border-box⟧; min-height: 44px; padding: 0 10px; font: inherit; color: #e6ede8; background: #1a201c; border: 1px solid #44504a; border-radius: 6px; }
  ol { padding-left: 20px; }
  li { margin: 8px 0; }
</style>
</head>
<body>
<h1>Recent sightings</h1>
<div class="filters">
  <button type="button">Today</button>
  <button type="button">This week</button>
  <button type="button">Rare only</button>
  <input type="search" aria-label="Search by species or place" placeholder="Species or place" data-fault>
</div>
<ol>
  <li>Spoonbill, two birds, north scrape, 07:10</li>
  <li>Marsh harrier, female, over the reedbed, 08:45</li>
  <li>Whimbrel, flock of eleven, sea wall, 09:20</li>
</ol>
</body>
</html>`,
};
