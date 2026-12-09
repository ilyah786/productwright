export default {
  title: 'A departures band shows its lines only in whatever height is left in a 232 px panel; the stop card above it wraps tall on a 390 px phone, the band shrinks to nothing and its departures vanish',
  viewport: { width: 390, height: 844 },
  state: 'A bus-stop page at the top; the stop card carries a long diversion notice, so at this width it is taller than the panel allows for.',
  axeRules: [],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const band = document.querySelector('[data-fault]');
    const lines = [...band.querySelectorAll('li')];
    const r = band.getBoundingClientRect();
    const visible = lines.filter((li) => { const b = li.getBoundingClientRect(); return b.bottom <= r.bottom + 0.5 && b.top >= r.top - 0.5 && b.height > 0; }).length;
    return { present: lines.length > 0 && visible === 0, value: { beyondLimitPx: lines.length ? Math.round(lines[0].getBoundingClientRect().bottom - r.bottom) : null, bandHeight: Math.round(r.height), departures: lines.length, visibleDepartures: visible } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Stop K, Mill Road · Valley Buses</title>
<style>
  :root { color-scheme: dark; }
  html { background: #111316; color: #e8eaee; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; padding: 16px; }
  .panel { ⟦height: 232px; overflow: hidden;¦⟧ display: flex; flex-direction: column; background: #1b1e23; border: 1px solid #353a43; border-radius: 12px; }
  .stop { flex: none; padding: 14px 16px; border-bottom: 1px solid #353a43; }
  .stop h1 { font-size: 22px; margin: 0 0 4px; }
  .stop p { margin: 0 0 6px; }
  .band { ⟦flex: 1 1 auto; min-height: 0; overflow: hidden;¦⟧ }
  .band ul { list-style: none; margin: 0; padding: 8px 16px; }
  .band li { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #2a2e35; }
  .after { margin-top: 16px; }
</style>
</head>
<body>
<div class="panel">
  <div class="stop">
    <h1>Stop K, Mill Road</h1>
    <p>Towards the town centre and the station.</p>
    <p>Diversion until Friday: buses leave from the temporary stop outside the library, about 100 metres north, while the road is resurfaced.</p>
    <p>Route 4 does not stop here after 19:00.</p>
  </div>
  <div class="band" data-fault>
    <ul>
      <li><span>4 · Station</span><span>3 min</span></li>
      <li><span>12 · Hospital</span><span>9 min</span></li>
      <li><span>4 · Station</span><span>18 min</span></li>
    </ul>
  </div>
</div>
<p class="after">Times are live from the bus trackers and may change.</p>
</body>
</html>`,
};
