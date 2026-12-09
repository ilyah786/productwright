export default {
  title: 'Gauge-reading notes and reader names are mixed from a dark wine colour with color-mix() at 52% and 41% against transparent, giving about 3.2:1 and 2.4:1 on white',
  viewport: { width: 1440, height: 900 },
  state: 'A volunteer river-gauge readings page, fully drawn.',
  axeRules: ['color-contrast'],
  axeRulesOnFixed: ['landmark-one-main', 'region'],
  selectors: ['[data-fault]'],
  probe: async () => {
    const measured = [...document.querySelectorAll('[data-fault]')].map((el) => ({ text: el.textContent.trim().slice(0, 30), ...contrastOf(el) }));
    return { present: measured.some((m) => m.ratio < 4.5), value: { lowest: Math.min(...measured.map((m) => m.ratio)), items: measured.slice(0, 4) } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gauge readings · Upper Leaden Watch</title>
<style>
  :root { color-scheme: light; --text-base: #4a1c2b;
          --text-second: color-mix(in srgb, var(--text-base) ⟦52%¦83%⟧, transparent);
          --text-third: color-mix(in srgb, var(--text-base) ⟦41%¦71%⟧, transparent); }
  html { background: #ffffff; color: var(--text-base); font: 16px/1.55 system-ui, sans-serif; }
  body { margin: 0 auto; padding: 36px 44px; max-width: 1064px; }
  h1 { font-size: 31px; line-height: 1.2; margin: 0 0 10px; }
  .summary { color: var(--text-second); margin: 0 0 26px; max-width: 640px; }
  .gauges { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
  .gauge { border: 1px solid #e6d8dc; border-radius: 6px; padding: 14px 18px 16px; }
  .gauge h2 { font-size: 17px; margin: 0 0 4px; }
  .level { font-size: 34px; font-weight: 700; line-height: 1.1; margin: 0 0 6px; }
  .note { color: var(--text-second); margin: 0 0 6px; }
  .reader { color: var(--text-third); font-size: 13px; }
  @media (max-width: 700px) { body { padding: 24px 16px; } .gauges { grid-template-columns: minmax(0, 1fr); } }
</style>
</head>
<body>
<h1>Gauge readings, Thursday morning</h1>
<p class="summary" data-fault>Levels are read by hand at seven each morning and posted here by nine. Readings above the red line go to the flood warden.</p>
<div class="gauges">
  <section class="gauge"><h2>Mill weir</h2><p class="level">0.82 m</p><p class="note" data-fault>Steady since Monday</p><span class="reader" data-fault>Read by Tomasz H.</span></section>
  <section class="gauge"><h2>Footbridge</h2><p class="level">1.14 m</p><p class="note" data-fault>Up 9 cm overnight</p><span class="reader" data-fault>Read by Adaeze N.</span></section>
  <section class="gauge"><h2>Ford Lane</h2><p class="level">0.47 m</p><p class="note" data-fault>Ford open to cars</p><span class="reader" data-fault>Read by Sigrun P.</span></section>
</div>
</body>
</html>`,
};
