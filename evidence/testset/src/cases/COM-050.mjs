export default {
  title: 'A still readings page keeps asking for an animation frame every frame and a timer every 250 ms to watch a header height and a stored setting that never change',
  viewport: { width: 375, height: 812 },
  state: 'A weather-station readings page with nothing moving on screen, measured from about 0.3 s after load for 1.5 s.',
  axeRules: [],
  axeRulesOnFixed: [],
  selectors: ['[data-fault]'],
  probe: async () => {
    await sleep(300);
    const a = await activity(1500);
    return { present: a.frames + a.timers > 10 && a.mutations === 0, value: { ...a, windowMs: 1500 } };
  },
  html: String.raw`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Readings · Copse Hill Weather Station</title>
<style>
  :root { color-scheme: dark; }
  html { background: #101418; color: #e3e9ef; font: 16px/1.5 system-ui, sans-serif; }
  body { margin: 0; }
  header { position: sticky; top: 0; padding: 12px 16px; background: #182029; }
  h1 { font-size: 21px; margin: 0; }
  main { padding: 16px; }
  .reading { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #2a3440; }
  .reading b { font-size: 20px; }
  .note { color: #b8c4d0; }
</style>
</head>
<body>
<header data-fault><h1>Copse Hill, 09:00 readings</h1></header>
<main>
  <div class="reading"><span>Air temperature</span><b>11.4 °C</b></div>
  <div class="reading"><span>Wind</span><b>SW 14 km/h</b></div>
  <div class="reading"><span>Rain since midnight</span><b>2.6 mm</b></div>
  <div class="reading"><span>Pressure</span><b>1012 hPa</b></div>
  <p class="note">Readings are taken by hand at 09:00 every day.</p>
</main>
<script>
  const header = document.querySelector('header');
  let headerHeight = header.offsetHeight, units = localStorage.getItem('units') || 'metric';
  function onHeaderHeight(h) { document.documentElement.style.scrollPaddingTop = h + 'px'; }
  function onUnits(u) { document.documentElement.dataset.units = u; }
  onHeaderHeight(headerHeight); onUnits(units);
  ⟦function watchHeader() { const h = header.offsetHeight; if (h !== headerHeight) { headerHeight = h; onHeaderHeight(h); } requestAnimationFrame(watchHeader); }
  function pollUnits() { const u = localStorage.getItem('units') || 'metric'; if (u !== units) { units = u; onUnits(u); } setTimeout(pollUnits, 250); }
  watchHeader(); pollUnits();¦new ResizeObserver(() => { const h = header.offsetHeight; if (h !== headerHeight) { headerHeight = h; onHeaderHeight(h); } }).observe(header);
  addEventListener('storage', (e) => { if (e.key === 'units') { units = e.newValue || 'metric'; onUnits(units); } });⟧
</script>
</body>
</html>`,
};
