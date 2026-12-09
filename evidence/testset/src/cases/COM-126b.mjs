export default {
  title: 'While the route file is loading, the download link hides its only text with the hidden attribute and shows an aria-hidden spinner, so the link has no accessible name',
  viewport: { width: 360, height: 740 },
  state: 'A trail page while the route file is still being prepared: the download link is in its loading state for the whole measurement.',
  axeRules: ['link-name'],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const anchor = document.querySelector('[data-fault]');
    const name = accName(anchor);
    return { present: name === '', value: { accessibleName: name, busy: anchor.getAttribute('aria-busy') } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Beacon Ridge trail · Upland Rambles</title>
<style>
  :root { color-scheme: light; }
  html { background: #f9faf7; color: #222821; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  .facts { color: #4a5548; margin: 0 0 16px; }
  .dl { display: inline-flex; align-items: center; gap: 8px; min-height: 48px; min-width: 48px; padding: 0 16px; box-sizing: border-box;
        color: #ffffff; background: #2f5d34; border-radius: 8px; text-decoration: none; }
  .dl svg { animation: turn 1s linear infinite; }
  @keyframes turn { to { transform: rotate(1turn); } }
  .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
</style>
</head>
<body>
<h1>Beacon Ridge trail</h1>
<p class="facts">11 km · 420 m of climbing · about 4 hours</p>
<p>From the village green, climb through the beech hanger to the trig point, then follow the ridge west and drop back down by the old drove road.</p>
<a class="dl" href="#gpx" aria-busy="true" data-fault>
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="30 14"/></svg>
  <span ⟦class="label" hidden¦class="label visually-hidden"⟧>Download route (GPX), preparing</span>
</a>
<p id="gpx">The route file works with most walking apps and GPS units.</p>
</body>
</html>`,
};
