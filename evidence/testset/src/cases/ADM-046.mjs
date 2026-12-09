export default {
  title: 'A six-column tide table about 600 px wide sits in no scrolling box, so the whole 390 px page scrolls sideways',
  viewport: { width: 390, height: 844 },
  state: 'A sailing-club tide page at the top, fully drawn.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const se = document.scrollingElement;
    const t = document.querySelector('[data-fault]').getBoundingClientRect();
    return { present: se.scrollWidth > innerWidth + 1, value: { beyondLimitPx: Math.round(pageRight() - innerWidth), pageScrollWidth: se.scrollWidth, viewportWidth: innerWidth, tableRight: Math.round(t.right) } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tide times · Saltmarsh Sailing Club</title>
<style>
  :root { color-scheme: dark; }
  html { background: #10161c; color: #e4ebf1; font: 15px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  table { border-collapse: collapse; }
  th, td { padding: 8px 12px; text-align: left; white-space: nowrap; border-bottom: 1px solid #2b3742; }
  th { color: #b7c6d3; font-weight: 600; }
  .scroll { overflow-x: auto; margin: 0 -16px; padding: 0 16px; }
  .note { margin-top: 16px; }
</style>
</head>
<body>
<h1>Tide times</h1>
<p>Harbour mouth, heights above chart datum.</p>
⟦¦<div class="scroll" role="region" aria-label="Tide table" tabindex="0">⟧
<table data-fault>
  <thead><tr><th>Day</th><th>High water</th><th>Height</th><th>Low water</th><th>Height</th><th>Daylight</th></tr></thead>
  <tbody>
    <tr><td>Mon 6 July</td><td>06:42, 19:05</td><td>4.8 m</td><td>00:31, 12:58</td><td>0.9 m</td><td>04:52–21:24</td></tr>
    <tr><td>Tue 7 July</td><td>07:30, 19:51</td><td>4.6 m</td><td>01:19, 13:44</td><td>1.1 m</td><td>04:53–21:23</td></tr>
    <tr><td>Wed 8 July</td><td>08:21, 20:40</td><td>4.4 m</td><td>02:08, 14:33</td><td>1.3 m</td><td>04:54–21:23</td></tr>
  </tbody>
</table>
⟦¦</div>⟧
<p class="note">Racing starts one hour before high water. Check the board by the slipway for changes.</p>
</body>
</html>`,
};
